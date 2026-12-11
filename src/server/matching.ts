import { Prisma } from "@prisma/client";
import { z } from "zod";
import type {
  MatchFilters,
  MatchInterpretation,
  MatchItem,
  MatchResponse,
  ProjectSummary,
  SuggestedNeedDraft,
} from "./api-types";
import { getAiProvider, type AiProvider, type AiProviderName } from "./ai";
import { db, toPgVectorLiteral } from "./db";
import { taxonomyLabels } from "./embedding-text";
import { spdxIdsForFilter, type LicenceFilter } from "./licences";
import { projectWithOwnerInclude, toProjectSummary } from "./projects";
import {
  AUDIENCES,
  CATEGORIES,
  classifyText,
  getCategory,
  isAudienceSlug,
  isSubcategorySlug,
  MAX_AUDIENCES,
  MAX_PROJECT_SUBCATEGORIES,
  sanitizeSlugs,
} from "./taxonomy";

export const MATCH_CANDIDATE_LIMIT = 20;
export const MATCH_MAX_RESULTS = 5;

/**
 * Minimum cosine similarity for a project to count as a match. The deterministic mock
 * (hashed bag-of-words) and real Gemini embeddings live on very different scales, so each
 * provider has its own default; `MATCH_MIN_SCORE` overrides both.
 */
export const DEFAULT_MATCH_THRESHOLDS: Record<AiProviderName, number> = {
  mock: 0.2,
  // Calibrated on gemini-embedding-001 (768 dims), pure semantic similarity, seeded + 60
  // harvested projects: true matches 0.74–0.80, unrelated / niche queries 0.60–0.71.
  vertex: 0.725,
  gemini: 0.725,
};

/** Ranking bonus when a project shares a subcategory / audience with the interpreted query. */
export const SUBCATEGORY_BOOST = 0.08;
export const AUDIENCE_BOOST = 0.04;

export function getMatchThreshold(
  provider: AiProviderName,
  env: Readonly<Record<string, string | undefined>> = process.env,
): number {
  const override = Number.parseFloat(env.MATCH_MIN_SCORE ?? "");
  if (Number.isFinite(override) && override >= 0 && override <= 1) return override;
  return DEFAULT_MATCH_THRESHOLDS[provider];
}

export interface ScoredCandidate {
  id: string;
  /** Ranking score (semantic similarity plus taxonomy bonus). */
  score: number;
  /** Pure semantic similarity; the threshold applies to this when present. */
  semanticScore?: number;
}

/**
 * Keeps candidates whose semantic similarity reaches the threshold, best ranking score first,
 * capped at `max`. The taxonomy bonus only reorders — it never lets an unrelated project in.
 */
export function selectMatches(
  candidates: readonly ScoredCandidate[],
  threshold: number,
  max: number = MATCH_MAX_RESULTS,
): ScoredCandidate[] {
  return candidates
    .filter(
      (candidate) =>
        Number.isFinite(candidate.score) &&
        (candidate.semanticScore ?? candidate.score) >= threshold,
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((candidate) => ({
      id: candidate.id,
      score: Math.min(1, Math.max(0, candidate.score)),
    }));
}

export interface RawCandidate {
  id: string;
  score: number;
  subcategories: readonly string[];
  audiences: readonly string[];
}

export interface RankedCandidate extends ScoredCandidate {
  matchedSubcategories: string[];
  matchedAudiences: string[];
}

/**
 * Hybrid ranking: semantic similarity plus a small bonus for taxonomy overlap with the
 * interpreted query, so "rezerwacje wizyt" projects win ties against loosely similar text.
 */
export function rankCandidates(
  candidates: readonly RawCandidate[],
  interpretation: MatchInterpretation,
): RankedCandidate[] {
  return candidates.map((candidate) => {
    const matchedSubcategories = interpretation.subcategories.filter((slug) =>
      candidate.subcategories.includes(slug),
    );
    const matchedAudiences = interpretation.audiences.filter((slug) =>
      candidate.audiences.includes(slug),
    );
    const boost =
      (matchedSubcategories.length > 0 ? SUBCATEGORY_BOOST : 0) +
      (matchedAudiences.length > 0 ? AUDIENCE_BOOST : 0);
    return {
      id: candidate.id,
      score: candidate.score + boost,
      semanticScore: candidate.score,
      matchedSubcategories,
      matchedAudiences,
    };
  });
}

export const interpretationSchema = z.object({
  subcategories: z.array(z.string()).max(8).default([]),
  audiences: z.array(z.string()).max(8).default([]),
});

export const INTERPRET_SYSTEM_INSTRUCTION = [
  "Jesteś wyszukiwarką Abandoned Projects. Przypisz zapytanie osoby nietechnicznej do stałej taksonomii.",
  'Zwróć wyłącznie JSON: {"subcategories": string[], "audiences": string[]}.',
  `subcategories: 0–${MAX_PROJECT_SUBCATEGORIES} identyfikatory z listy PODKATEGORIE — czego potrzebuje osoba.`,
  `audiences: 0–${MAX_AUDIENCES} identyfikatory z listy ODBIORCY — kim jest osoba pytająca.`,
  "Używaj wyłącznie identyfikatorów z list. Gdy nic nie pasuje, zwróć puste listy.",
  "",
  "PODKATEGORIE:",
  ...CATEGORIES.flatMap((category) =>
    category.subcategories.map((sub) => `- ${sub.slug} — ${category.name}: ${sub.name}`),
  ),
  "ODBIORCY:",
  ...AUDIENCES.map((audience) => `- ${audience.slug} — ${audience.name}`),
].join("\n");

export function sanitizeInterpretation(raw: {
  subcategories: readonly string[];
  audiences: readonly string[];
}): MatchInterpretation {
  return {
    subcategories: sanitizeSlugs(raw.subcategories, isSubcategorySlug, MAX_PROJECT_SUBCATEGORIES),
    audiences: sanitizeSlugs(raw.audiences, isAudienceSlug, MAX_AUDIENCES),
  };
}

/** Maps the query onto the taxonomy with the AI; falls back to the keyword classifier. */
export async function interpretQuery(ai: AiProvider, query: string): Promise<MatchInterpretation> {
  try {
    const raw = await ai.generateJson({
      prompt: `ZAPYTANIE: ${query}`,
      systemInstruction: INTERPRET_SYSTEM_INSTRUCTION,
      schema: interpretationSchema,
      task: "interpret_query",
    });
    return sanitizeInterpretation(raw);
  } catch (error) {
    console.warn(
      "Query interpretation failed, using keyword classifier:",
      error instanceof Error ? error.message : error,
    );
    return sanitizeInterpretation(classifyText(query));
  }
}

/** SQL conditions for the optional hard filters chosen in the search form. */
export function buildMatchFilterSql(filters: MatchFilters | undefined): Prisma.Sql[] {
  const conditions: Prisma.Sql[] = [];
  const category = filters?.category ? getCategory(filters.category) : undefined;
  if (category) {
    const slugs = category.subcategories.map((sub) => sub.slug);
    conditions.push(Prisma.sql`"subcategories" && ${slugs}::text[]`);
  }
  if (filters?.audience && isAudienceSlug(filters.audience)) {
    conditions.push(Prisma.sql`${filters.audience} = ANY("audiences")`);
  }
  if (filters?.licence) {
    const ids = spdxIdsForFilter(filters.licence as LicenceFilter);
    conditions.push(Prisma.sql`"licence" = ANY(${ids}::text[])`);
  }
  return conditions;
}

export const gapAnalysisSchema = z.object({
  coJuzMa: z.array(z.string().trim().min(1)).min(1).max(6),
  czegoBrakuje: z.array(z.string().trim().min(1)).max(6),
  explanation: z.string().trim().min(1).max(600),
});

export type GapAnalysis = z.infer<typeof gapAnalysisSchema>;

export const GAP_SYSTEM_INSTRUCTION = [
  "Jesteś doradcą Abandoned Projects. Porównujesz potrzebę osoby nietechnicznej z gotowym projektem open-source.",
  "Odpowiadasz wyłącznie po polsku, prostym językiem, bez żargonu technicznego.",
  'Zwróć JSON: {"coJuzMa": string[], "czegoBrakuje": string[], "explanation": string}.',
  "coJuzMa: 2–4 funkcje projektu, które odpowiadają na tę konkretną potrzebę.",
  "czegoBrakuje: 1–4 rzeczy z potrzeby, których projekt jeszcze nie ma (pusta lista tylko, gdy pokrywa wszystko).",
  "explanation: 1–2 zdania, dlaczego projekt pasuje lub pasuje częściowo. Nie wymyślaj funkcji spoza opisu projektu.",
].join("\n");

/**
 * Prompt for the per-project gap analysis. The `CO_DZIALA:` / `BRAKUJE:` lines are also
 * read by the deterministic mock provider, so keep that format stable.
 */
export function buildGapPrompt(query: string, project: ProjectSummary): string {
  return [
    `Potrzeba użytkownika: ${query}`,
    "",
    `TYTUŁ: ${project.title}`,
    `OPIS: ${project.summary}`,
    `KATEGORIE: ${taxonomyLabels(project.subcategories, project.audiences)}`,
    `TAGI: ${project.tags.join(", ")}`,
    ...project.whatWorks.map((item) => `CO_DZIALA: ${item}`),
    ...project.whatMissing.map((item) => `BRAKUJE: ${item}`),
  ].join("\n");
}

/** Gap analysis straight from the author's card — used when the AI call fails. */
export function fallbackGapAnalysis(project: ProjectSummary): GapAnalysis {
  return {
    coJuzMa: project.whatWorks.slice(0, 4),
    czegoBrakuje: project.whatMissing.slice(0, 4),
    explanation: `Projekt „${project.title}” odpowiada na część Twojej potrzeby — sprawdź, co już działa, a czego brakuje.`,
  };
}

/** Pre-fills a Needs Board post from an unmatched search query. */
export function suggestNeedDraft(
  query: string,
  interpretation: MatchInterpretation = { subcategories: [], audiences: [] },
): SuggestedNeedDraft {
  const clean = query.replace(/\s+/g, " ").trim();
  const firstSentence = clean.split(/(?<=[.!?])\s/)[0] ?? clean;
  let title = firstSentence.replace(/[.!?]+$/, "");
  if (title.length > 90) {
    const cut = title.slice(0, 90);
    const lastSpace = cut.lastIndexOf(" ");
    title = `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    description: clean,
    tags: [],
    subcategories: interpretation.subcategories,
    audiences: interpretation.audiences,
  };
}

export async function analyseGap(
  ai: AiProvider,
  query: string,
  project: ProjectSummary,
): Promise<GapAnalysis> {
  try {
    return await ai.generateJson({
      prompt: buildGapPrompt(query, project),
      systemInstruction: GAP_SYSTEM_INSTRUCTION,
      schema: gapAnalysisSchema,
      task: "match_gap",
    });
  } catch (error) {
    console.warn(
      "Gap analysis failed, using the project card instead:",
      error instanceof Error ? error.message : error,
    );
    return fallbackGapAnalysis(project);
  }
}

/** The published projects closest to the query vector, honouring the hard filters. */
async function nearestPublishedProjects(
  queryVector: readonly number[],
  filters: MatchFilters,
): Promise<{ id: string; score: number; subcategories: string[]; audiences: string[] }[]> {
  const vectorLiteral = toPgVectorLiteral(queryVector);
  const filterSql = buildMatchFilterSql(filters);
  const extraWhere =
    filterSql.length > 0 ? Prisma.sql` AND ${Prisma.join(filterSql, " AND ")}` : Prisma.empty;
  const rows = await db.$queryRaw<
    { id: string; score: number; subcategories: string[]; audiences: string[] }[]
  >`
    SELECT "id", "subcategories", "audiences", 1 - ("embedding" <=> ${vectorLiteral}::vector) AS score
    FROM "Project"
    WHERE "published" = true AND "embedding" IS NOT NULL${extraWhere}
    ORDER BY "embedding" <=> ${vectorLiteral}::vector
    LIMIT ${MATCH_CANDIDATE_LIMIT}
  `;
  // Raw queries do not guarantee a JS number for computed columns.
  return rows.map((row) => ({ ...row, score: Number(row.score) }));
}

/** Public summaries of the given projects, keyed by id. */
async function loadSummaries(ids: string[]): Promise<Map<string, ProjectSummary>> {
  const projects = await db.project.findMany({
    where: { id: { in: ids } },
    include: projectWithOwnerInclude,
  });
  return new Map(projects.map((project) => [project.id, toProjectSummary(project)]));
}

/**
 * Turns selected candidates into match items: loads their public summaries and runs the
 * gap analysis for each in parallel. Candidates whose project is gone are dropped.
 */
export async function buildMatchItems(
  ai: AiProvider,
  query: string,
  selected: readonly ScoredCandidate[],
  ranked: readonly RankedCandidate[],
): Promise<MatchItem[]> {
  const byId = await loadSummaries(selected.map((candidate) => candidate.id));
  const rankingById = new Map(ranked.map((candidate) => [candidate.id, candidate]));
  return Promise.all(
    selected.flatMap((candidate): Promise<MatchItem>[] => {
      const project = byId.get(candidate.id);
      if (!project) return [];
      const ranking = rankingById.get(candidate.id);
      return [
        analyseGap(ai, query, project).then((gap) => ({
          project,
          score: Number(candidate.score.toFixed(4)),
          coJuzMa: gap.coJuzMa,
          czegoBrakuje: gap.czegoBrakuje,
          explanation: gap.explanation,
          matchedSubcategories: ranking?.matchedSubcategories ?? [],
          matchedAudiences: ranking?.matchedAudiences ?? [],
        })),
      ];
    }),
  );
}

export async function matchProjects(
  query: string,
  filters: MatchFilters = {},
): Promise<MatchResponse> {
  const ai = getAiProvider();
  const [queryVector, interpretation] = await Promise.all([
    ai.embed(query, "RETRIEVAL_QUERY"),
    interpretQuery(ai, query),
  ]);
  const ranked = rankCandidates(
    await nearestPublishedProjects(queryVector, filters),
    interpretation,
  );
  const selected = selectMatches(ranked, getMatchThreshold(ai.name));

  if (selected.length === 0) {
    return {
      query,
      interpretation,
      matched: false,
      matches: [],
      suggestedNeed: suggestNeedDraft(query, interpretation),
    };
  }

  const matches = await buildMatchItems(ai, query, selected, ranked);
  return { query, interpretation, matched: matches.length > 0, matches };
}

export interface CatalogueHit {
  project: ProjectSummary;
  score: number;
}

/**
 * Lightweight catalogue search (no gap analysis): semantic similarity with hard filters and the
 * same threshold as the seeker search. Used by the chat assistant, which explains picks itself.
 */
export async function searchCatalogue(
  query: string,
  filters: MatchFilters = {},
  options: { interpretation?: MatchInterpretation; limit?: number } = {},
): Promise<CatalogueHit[]> {
  const ai = getAiProvider();
  const queryVector = await ai.embed(query, "RETRIEVAL_QUERY");
  const ranked = rankCandidates(
    await nearestPublishedProjects(queryVector, filters),
    options.interpretation ?? { subcategories: [], audiences: [] },
  );
  const selected = selectMatches(
    ranked,
    getMatchThreshold(ai.name),
    options.limit ?? MATCH_CANDIDATE_LIMIT,
  );
  if (selected.length === 0) return [];
  const byId = await loadSummaries(selected.map((row) => row.id));
  return selected.flatMap((row) => {
    const project = byId.get(row.id);
    return project ? [{ project, score: Number(row.score.toFixed(4)) }] : [];
  });
}
