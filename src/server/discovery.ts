import { z } from "zod";
import { getAiProvider } from "./ai";
import type { GitHubDiscoveryResponse, MatchItem } from "./api-types";
import { db } from "./db";
import {
  fetchReadme,
  GitHubRateLimitError,
  searchRepositories,
  type SearchedRepo,
} from "./github/client";
import { prepareHarvested, storeHarvested } from "./harvest";
import { getLicenceInfo } from "./licences";
import {
  analyseGap,
  getMatchThreshold,
  rankCandidates,
  selectMatches,
  suggestNeedDraft,
} from "./matching";
import { projectWithOwnerInclude, toProjectSummary } from "./projects";
import { classifyText, getSubcategory } from "./taxonomy";

/**
 * Live GitHub discovery for the seeker's search: when the catalogue has few good matches,
 * look for open-source tools on GitHub right away, card the best few with AI and keep only
 * those that really fit the need. Kept ones join the catalogue (source GITHUB, mode USE).
 */

/** Repos carded per search — each costs one AI call, so keep it small. */
export const DISCOVERY_MAX_CANDIDATES = 3;
export const DISCOVERY_MAX_QUERIES = 2;
export const DISCOVERY_MIN_STARS = 2;

export function isGitHubDiscoveryEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const flag = env.GITHUB_DISCOVERY?.trim().toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  // Off with the deterministic mock (CI, offline demo) — it would hit GitHub live for nothing.
  const provider = env.AI_PROVIDER?.trim().toLowerCase();
  return provider === "gemini" || provider === "vertex";
}

export const keywordsSchema = z.object({
  queries: z.array(z.string()).max(5).default([]),
});

export const KEYWORDS_SYSTEM_INSTRUCTION = [
  "Zamieniasz potrzebę osoby nietechnicznej (po polsku) na frazy do wyszukiwarki repozytoriów GitHub.",
  'Zwróć wyłącznie JSON: {"queries": string[]}.',
  `Podaj 1–${DISCOVERY_MAX_QUERIES} krótkie frazy PO ANGIELSKU (2–4 słowa), opisujące aplikację, która rozwiąże problem.`,
  "Bez operatorów wyszukiwania, cudzysłowów i nazw języków programowania.",
  'Przykład: "pasieka z czujnikami temperatury" → {"queries": ["beekeeping hive management", "beehive monitoring"]}.',
].join("\n");

/** Keeps plain lowercase keyword phrases only — they are pasted into a GitHub search query. */
export function sanitizeKeywords(queries: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of queries) {
    const phrase = raw
      .toLowerCase()
      .replace(/[^a-z0-9 -]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (phrase.length < 3 || phrase.length > 60 || out.includes(phrase)) continue;
    out.push(phrase);
    if (out.length >= DISCOVERY_MAX_QUERIES) break;
  }
  return out;
}

export function buildDiscoveryQuery(phrase: string): string {
  return `${phrase} in:name,description,topics fork:false archived:false stars:>=${DISCOVERY_MIN_STARS}`;
}

/** Why a search hit is not offered to a seeker, or `null` if it can be. */
export function discoveryRejection(repo: SearchedRepo, known: ReadonlySet<string>): string | null {
  if (known.has(repo.fullName.toLowerCase())) return "already-in-catalogue";
  if (repo.fork || repo.archived) return "fork-or-archived";
  if (!repo.description || repo.description.trim().length < 15) return "no-description";
  if (!repo.licence || getLicenceInfo(repo.licence).kind === "unknown") return "no-licence";
  return null;
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  return normA > 0 && normB > 0 ? dot / Math.sqrt(normA * normB) : 0;
}

async function keywordsFor(query: string, subcategories: readonly string[]): Promise<string[]> {
  try {
    const result = await getAiProvider().generateJson({
      prompt: `POTRZEBA: ${query}`,
      systemInstruction: KEYWORDS_SYSTEM_INSTRUCTION,
      schema: keywordsSchema,
      task: "github_keywords",
    });
    const phrases = sanitizeKeywords(result.queries);
    if (phrases.length > 0) return phrases;
  } catch (error) {
    console.warn("GitHub keywords failed:", error instanceof Error ? error.message : error);
  }
  // Fallback: the fixed English search phrases of the matched subcategories.
  return sanitizeKeywords(
    subcategories.map((slug) => getSubcategory(slug)?.github ?? "").filter(Boolean),
  );
}

export async function discoverOnGitHub(query: string): Promise<GitHubDiscoveryResponse> {
  const interpretation = classifyText(query);
  const empty: GitHubDiscoveryResponse = {
    query,
    interpretation,
    matched: false,
    matches: [],
    suggestedNeed: suggestNeedDraft(query, interpretation),
    searchedGitHub: false,
    discovered: 0,
  };
  if (!isGitHubDiscoveryEnabled()) return empty;

  const ai = getAiProvider();
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;
  const [queryVector, phrases, existing] = await Promise.all([
    ai.embed(query, "RETRIEVAL_QUERY"),
    keywordsFor(query, interpretation.subcategories),
    db.project.findMany({ select: { repoFullName: true } }),
  ]);
  if (phrases.length === 0) return empty;

  const known = new Set(existing.map((row) => row.repoFullName.toLowerCase()));
  let hits: SearchedRepo[];
  try {
    hits = (
      await Promise.all(
        phrases.map((phrase) =>
          searchRepositories(buildDiscoveryQuery(phrase), {
            perPage: 6,
            sort: "best-match",
            token,
          }),
        ),
      )
    ).flat();
  } catch (error) {
    if (error instanceof GitHubRateLimitError) return { ...empty, searchedGitHub: true };
    throw error;
  }

  const candidates: SearchedRepo[] = [];
  for (const repo of hits) {
    if (candidates.length >= DISCOVERY_MAX_CANDIDATES) break;
    if (discoveryRejection(repo, known)) continue;
    known.add(repo.fullName.toLowerCase());
    candidates.push(repo);
  }

  const threshold = getMatchThreshold(ai.name);
  const stored = await Promise.all(
    candidates.map(async (repo) => {
      try {
        const readme = await fetchReadme(repo.fullName, token);
        const { card, embedding } = await prepareHarvested({ ...repo, readme });
        if (!embedding) return null;
        const score = cosineSimilarity(queryVector, embedding);
        // Only repos that really fit this need join the catalogue.
        if (score < threshold) return null;
        const { id } = await storeHarvested(repo, card, embedding);
        return { id, score, subcategories: card.subcategories, audiences: card.audiences };
      } catch (error) {
        console.warn(
          `GitHub discovery skipped ${repo.fullName}:`,
          error instanceof Error ? error.message : error,
        );
        return null;
      }
    }),
  );
  const found = stored.filter((row) => row !== null);
  if (found.length === 0) return { ...empty, searchedGitHub: true };

  const selected = selectMatches(rankCandidates(found, interpretation), threshold);
  const ranked = new Map(rankCandidates(found, interpretation).map((row) => [row.id, row]));
  const projects = await db.project.findMany({
    where: { id: { in: selected.map((row) => row.id) } },
    include: projectWithOwnerInclude,
  });
  const byId = new Map(projects.map((project) => [project.id, toProjectSummary(project)]));

  const matches = await Promise.all(
    selected.flatMap((candidate): Promise<MatchItem>[] => {
      const project = byId.get(candidate.id);
      if (!project) return [];
      return [
        analyseGap(ai, query, project).then((gap) => ({
          project,
          score: Number(candidate.score.toFixed(4)),
          coJuzMa: gap.coJuzMa,
          czegoBrakuje: gap.czegoBrakuje,
          explanation: gap.explanation,
          matchedSubcategories: ranked.get(candidate.id)?.matchedSubcategories ?? [],
          matchedAudiences: ranked.get(candidate.id)?.matchedAudiences ?? [],
        })),
      ];
    }),
  );

  return {
    query,
    interpretation,
    matched: matches.length > 0,
    matches,
    searchedGitHub: true,
    discovered: matches.length,
  };
}
