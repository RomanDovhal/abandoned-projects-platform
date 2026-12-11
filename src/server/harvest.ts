import { getAiProvider } from "./ai";
import { cardFromMaterial, type RepoMaterial } from "./cards";
import { db, toPgVectorLiteral } from "./db";
import { projectEmbeddingText } from "./embedding-text";
import {
  fetchReadme,
  GitHubRateLimitError,
  searchRepositories,
  type SearchedRepo,
} from "./github/client";
import type { GeneratedProjectCard } from "./api-types";
import { getLicenceInfo } from "./licences";
import { nextFreeSlug } from "./projects";
import { CATEGORIES, type Subcategory } from "./taxonomy";
import { slugify } from "./validation";

/** Hard cap for one catalogue: harvested projects are a starter set, not a GitHub mirror. */
export const HARVEST_MAX_PROJECTS = 60;
export const HARVEST_DEFAULT_STALE_MONTHS = 6;
export const HARVEST_DEFAULT_MIN_STARS = 3;
export const HARVEST_DEFAULT_PER_SUBCATEGORY = 2;
/**
 * Projects taken from GitHub (author not on Abandoned Projects) are always "use under the licence":
 * we must not claim the author looks for a co-author or wants to hand the project over.
 */
export const HARVESTED_MODE = "USE" as const;

export interface HarvestOptions {
  /** How many projects to add in this run (capped by HARVEST_MAX_PROJECTS minus already harvested). */
  limit?: number;
  token?: string;
  staleMonths?: number;
  minStars?: number;
  perSubcategory?: number;
  /** Only these subcategory slugs (default: all, interleaved across categories). */
  subcategories?: string[];
  dryRun?: boolean;
  /** Pause between AI calls (Gemini free tier allows ~10 requests/minute). */
  aiDelayMs?: number;
  now?: Date;
  log?: (message: string) => void;
}

export interface HarvestReport {
  added: { slug: string; repoFullName: string; subcategories: string[]; licence: string }[];
  skipped: { repoFullName: string; reason: string }[];
  searches: number;
}

/** Subcategories interleaved across categories, so a short run still covers every category. */
export function interleavedSubcategories(only?: readonly string[]): Subcategory[] {
  const columns = CATEGORIES.map((category) =>
    category.subcategories.filter((sub) => !only?.length || only.includes(sub.slug)),
  );
  const out: Subcategory[] = [];
  const depth = Math.max(0, ...columns.map((column) => column.length));
  for (let row = 0; row < depth; row += 1) {
    for (const column of columns) {
      const sub = column[row];
      if (sub) out.push(sub);
    }
  }
  return out;
}

export function pushedBeforeDate(now: Date, staleMonths: number): string {
  const date = new Date(now);
  date.setUTCMonth(date.getUTCMonth() - staleMonths);
  return date.toISOString().slice(0, 10);
}

/** GitHub Search query for "abandoned but usable" repositories of one subcategory. */
export function buildHarvestQuery(
  sub: Subcategory,
  pushedBefore: string,
  minStars: number,
): string {
  return `${sub.github} in:name,description,topics fork:false stars:>=${minStars} pushed:<${pushedBefore}`;
}

/** Why a search hit cannot be harvested, or `null` if it can. */
export function harvestRejection(
  repo: SearchedRepo,
  known: ReadonlySet<string>,
  pushedBefore: string,
): string | null {
  if (known.has(repo.fullName.toLowerCase())) return "już w katalogu";
  if (repo.fork) return "fork";
  if (!repo.description || repo.description.trim().length < 15) return "brak opisu";
  if (!repo.licence) return "brak licencji — nie wolno go ponownie użyć";
  const licence = getLicenceInfo(repo.licence);
  if (licence.kind === "unknown") return `nieobsługiwana licencja ${repo.licence}`;
  if (repo.pushedAt && repo.pushedAt.slice(0, 10) >= pushedBefore)
    return "nadal aktywnie rozwijany";
  return null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function searchWithRetry(
  query: string,
  token: string | undefined,
  log: (message: string) => void,
): Promise<SearchedRepo[]> {
  try {
    return await searchRepositories(query, { perPage: 10, sort: "best-match", token });
  } catch (error) {
    if (!(error instanceof GitHubRateLimitError)) throw error;
    const waitMs = Math.min(
      65_000,
      Math.max(5_000, (error.resetAt?.getTime() ?? Date.now() + 60_000) - Date.now() + 1_000),
    );
    log(`  limit wyszukiwania GitHuba — czekam ${Math.round(waitMs / 1000)} s`);
    await sleep(waitMs);
    return searchRepositories(query, { perPage: 10, sort: "best-match", token });
  }
}

/** AI card + embedding for a GitHub repo; `endUserTool: false` means "skip: tool for developers". */
export async function prepareHarvested(material: RepoMaterial) {
  const { card, endUserTool } = await cardFromMaterial(material);
  if (!endUserTool) return { card, endUserTool, embedding: null };
  const embedding = await getAiProvider().embed(projectEmbeddingText(card), "RETRIEVAL_DOCUMENT");
  return { card, endUserTool, embedding };
}

/** Stores a harvested card (author not on Abandoned Projects, mode forced to USE). */
export async function storeHarvested(
  repo: SearchedRepo,
  card: GeneratedProjectCard,
  embedding: number[],
): Promise<{ id: string; slug: string }> {
  const base = slugify(card.title) || slugify(repo.fullName.replace("/", "-"));
  const taken = await db.project.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  const slug = nextFreeSlug(base, new Set(taken.map((row) => row.slug)));

  const id = await db.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        slug,
        ownerId: null,
        source: "GITHUB",
        repoUrl: repo.htmlUrl,
        repoFullName: repo.fullName,
        title: card.title,
        summary: card.summary,
        tags: card.tags,
        subcategories: card.subcategories,
        audiences: card.audiences,
        stack: card.stack,
        readiness: card.readiness,
        licence: card.suggestedLicence,
        // The author never offered co-development or a handover — only what the licence allows.
        mode: HARVESTED_MODE,
        whatWorks: card.whatWorks,
        whatMissing: card.whatMissing,
        linkedinText: card.linkedinText,
        githubOwnerLogin: repo.ownerLogin,
        githubOwnerAvatar: repo.ownerAvatar,
        githubStars: repo.stars,
        githubLanguage: repo.language,
        githubTopics: repo.topics,
        githubPushedAt: repo.pushedAt ? new Date(repo.pushedAt) : null,
        published: true,
      },
      select: { id: true },
    });
    await tx.$executeRaw`
      UPDATE "Project" SET "embedding" = ${toPgVectorLiteral(embedding)}::vector WHERE "id" = ${created.id}
    `;
    return created.id;
  });
  return { id, slug };
}

async function saveHarvested(
  repo: SearchedRepo,
  material: RepoMaterial,
): Promise<HarvestReport["added"][number] | null> {
  const { card, embedding } = await prepareHarvested(material);
  if (!embedding) return null;
  const { slug } = await storeHarvested(repo, card, embedding);
  return {
    slug,
    repoFullName: repo.fullName,
    subcategories: card.subcategories,
    licence: card.suggestedLicence,
  };
}

/**
 * Fills the catalogue with abandoned public GitHub repositories (author not on Abandoned Projects):
 * GitHub Search per subcategory → licence/activity filters → README via the REST API →
 * AI card + taxonomy → embedding. Never exceeds HARVEST_MAX_PROJECTS harvested projects.
 */
export async function harvestGitHub(options: HarvestOptions = {}): Promise<HarvestReport> {
  const log = options.log ?? (() => {});
  const now = options.now ?? new Date();
  const pushedBefore = pushedBeforeDate(now, options.staleMonths ?? HARVEST_DEFAULT_STALE_MONTHS);
  const minStars = options.minStars ?? HARVEST_DEFAULT_MIN_STARS;
  const perSubcategory = options.perSubcategory ?? HARVEST_DEFAULT_PER_SUBCATEGORY;
  const ai = getAiProvider();
  const aiDelayMs = options.aiDelayMs ?? (ai.name === "mock" ? 0 : 6_500);
  // Unauthenticated search allows 10 requests/minute, with a token 30.
  const searchDelayMs = options.token ? 2_100 : 6_500;

  const existing = await db.project.findMany({ select: { repoFullName: true, source: true } });
  const known = new Set(existing.map((row) => row.repoFullName.toLowerCase()));
  const alreadyHarvested = existing.filter((row) => row.source === "GITHUB").length;
  const budget = Math.max(
    0,
    Math.min(options.limit ?? HARVEST_MAX_PROJECTS, HARVEST_MAX_PROJECTS - alreadyHarvested),
  );
  const report: HarvestReport = { added: [], skipped: [], searches: 0 };
  log(
    `Zbieram do ${budget} projektów (już zebrane: ${alreadyHarvested}/${HARVEST_MAX_PROJECTS}), ` +
      `bez zmian od ${pushedBefore}, min. ${minStars}★, AI: ${ai.name}.`,
  );
  if (budget === 0) return report;

  for (const sub of interleavedSubcategories(options.subcategories)) {
    if (report.added.length >= budget) break;
    if (report.searches > 0) await sleep(searchDelayMs);
    const query = buildHarvestQuery(sub, pushedBefore, minStars);
    log(`• ${sub.name}: ${query}`);
    report.searches += 1;

    let hits: SearchedRepo[];
    try {
      hits = await searchWithRetry(query, options.token, log);
    } catch (error) {
      log(`  błąd wyszukiwania: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }

    let takenHere = 0;
    for (const repo of hits) {
      if (takenHere >= perSubcategory || report.added.length >= budget) break;
      const rejection = harvestRejection(repo, known, pushedBefore);
      if (rejection) {
        report.skipped.push({ repoFullName: repo.fullName, reason: rejection });
        continue;
      }
      known.add(repo.fullName.toLowerCase());

      if (options.dryRun) {
        report.added.push({
          slug: "(dry-run)",
          repoFullName: repo.fullName,
          subcategories: [sub.slug],
          licence: repo.licence ?? "",
        });
        takenHere += 1;
        log(`  + ${repo.fullName} (${repo.licence}, ${repo.stars}★) [dry-run]`);
        continue;
      }

      try {
        const readme = await fetchReadme(repo.fullName, options.token);
        const added = await saveHarvested(repo, { ...repo, readme });
        if (aiDelayMs > 0) await sleep(aiDelayMs);
        if (!added) {
          report.skipped.push({
            repoFullName: repo.fullName,
            reason: "narzędzie dla programistów",
          });
          log(`  − ${repo.fullName}: AI ocenia, że to narzędzie dla programistów`);
          continue;
        }
        report.added.push(added);
        takenHere += 1;
        log(`  + ${repo.fullName} → /projekty/${added.slug} [${added.subcategories.join(", ")}]`);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        report.skipped.push({ repoFullName: repo.fullName, reason });
        log(`  ! ${repo.fullName}: ${reason}`);
      }
    }
  }

  return report;
}
