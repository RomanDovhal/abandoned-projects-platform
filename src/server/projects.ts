import type { Prisma } from "@prisma/client";
import type {
  GitHubStats,
  ProjectDetail,
  ProjectListResponse,
  ProjectSummary,
  PublicAuthor,
} from "./api-types";
import { getAiProvider } from "./ai";
import { db, toPgVectorLiteral } from "./db";
import { projectEmbeddingText } from "./embedding-text";
import { spdxIdsForFilter, type LicenceFilter } from "./licences";
import { githubPreviewImage, mediaUrl, parseVideoUrl } from "./showcase";
import { getCategory, getCategoryOfSubcategory } from "./taxonomy";
import { slugify, type ProjectListQuery, type UpdateProjectInput } from "./validation";
import type { createProjectSchema } from "./validation";
import type { z } from "zod";

export { projectEmbeddingText };

export const publicAuthorSelect = {
  id: true,
  name: true,
  githubLogin: true,
  image: true,
} satisfies Prisma.UserSelect;

/** Media metadata only — image bytes are never loaded with projects. */
export const mediaMetaSelect = {
  id: true,
  alt: true,
  width: true,
  height: true,
  position: true,
} satisfies Prisma.ProjectMediaSelect;

export const projectWithOwnerInclude = {
  owner: { select: publicAuthorSelect },
  media: { select: mediaMetaSelect, orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.ProjectInclude;

export type ProjectWithOwner = Prisma.ProjectGetPayload<{
  include: typeof projectWithOwnerInclude;
}>;

export function toPublicAuthor(user: {
  id: string;
  name: string | null;
  githubLogin: string | null;
  image: string | null;
}): PublicAuthor {
  return {
    id: user.id,
    name: user.name,
    githubLogin: user.githubLogin,
    image: user.image,
  };
}

export function toGitHubStats(project: {
  githubOwnerLogin: string | null;
  githubStars: number | null;
  githubLanguage: string | null;
  githubTopics: string[];
  githubPushedAt: Date | null;
  repoFullName: string;
}): GitHubStats {
  return {
    ownerLogin: project.githubOwnerLogin ?? project.repoFullName.split("/")[0] ?? null,
    stars: project.githubStars,
    language: project.githubLanguage,
    topics: project.githubTopics,
    pushedAt: project.githubPushedAt?.toISOString() ?? null,
  };
}

function toMediaItem(media: ProjectWithOwner["media"][number]) {
  return {
    id: media.id,
    url: mediaUrl(media.id),
    alt: media.alt,
    width: media.width,
    height: media.height,
  };
}

/** First uploaded photo, otherwise GitHub's generated preview of the repository. */
export function toCover(project: Pick<ProjectWithOwner, "media" | "repoFullName" | "title">) {
  const first = project.media[0];
  if (first) return { kind: "upload" as const, ...toMediaItem(first) };
  return {
    kind: "github" as const,
    id: null,
    url: githubPreviewImage(project.repoFullName),
    alt: `Podgląd repozytorium ${project.repoFullName} na GitHubie`,
    width: 1200,
    height: 600,
  };
}

export function toProjectSummary(project: ProjectWithOwner): ProjectSummary {
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    tags: project.tags,
    subcategories: project.subcategories,
    audiences: project.audiences,
    stack: project.stack,
    readiness: project.readiness,
    licence: project.licence,
    // Harvested projects only offer what the licence allows — never a handover or co-authoring.
    mode: project.source === "GITHUB" ? "USE" : project.mode,
    repoUrl: project.repoUrl,
    repoFullName: project.repoFullName,
    whatWorks: project.whatWorks,
    whatMissing: project.whatMissing,
    owner: project.owner ? toPublicAuthor(project.owner) : null,
    createdAt: project.createdAt.toISOString(),
    source: project.source,
    github: toGitHubStats(project),
    cover: toCover(project),
  };
}

export function toProjectDetail(project: ProjectWithOwner): ProjectDetail {
  return {
    ...toProjectSummary(project),
    linkedinText: project.linkedinText,
    updatedAt: project.updatedAt.toISOString(),
    description: project.description,
    requirements: project.requirements,
    videoUrl: project.videoUrl,
    videoEmbedUrl: parseVideoUrl(project.videoUrl)?.embedUrl ?? null,
    demoUrl: project.demoUrl,
    media: project.media.map(toMediaItem),
    published: project.published,
  };
}

/** Builds the Prisma filter for the public catalogue. Pure, so it is unit-tested directly. */
type CatalogueFilters = Pick<
  ProjectListQuery,
  | "tag"
  | "q"
  | "mode"
  | "readiness"
  | "category"
  | "subcategory"
  | "audience"
  | "licence"
  | "source"
>;

/** Taxonomy and licence conditions shared by the catalogue and AI matching (AND-ed). */
export function buildTaxonomyConditions(filters: {
  category?: string;
  subcategory?: string;
  audience?: string;
  licence?: string;
}): Prisma.ProjectWhereInput[] {
  const and: Prisma.ProjectWhereInput[] = [];
  const category = filters.category ? getCategory(filters.category) : undefined;
  if (category) {
    and.push({ subcategories: { hasSome: category.subcategories.map((sub) => sub.slug) } });
  }
  if (filters.subcategory) and.push({ subcategories: { has: filters.subcategory } });
  if (filters.audience) and.push({ audiences: { has: filters.audience } });
  if (filters.licence) {
    and.push({ licence: { in: spdxIdsForFilter(filters.licence as LicenceFilter) } });
  }
  return and;
}

export function buildProjectWhere(filters: Partial<CatalogueFilters>): Prisma.ProjectWhereInput {
  const where: Prisma.ProjectWhereInput = { published: true };
  const and = buildTaxonomyConditions(filters);
  if (and.length > 0) where.AND = and;
  if (filters.source) where.source = filters.source;
  if (filters.tag) where.tags = { has: filters.tag };
  if (filters.mode) where.mode = filters.mode;
  if (filters.readiness) where.readiness = filters.readiness;
  if (filters.q) {
    const q = filters.q;
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { summary: { contains: q, mode: "insensitive" } },
      { tags: { has: q.toLowerCase() } },
      { stack: { has: q } },
    ];
  }
  return where;
}

export async function listProjects(filters: ProjectListQuery): Promise<ProjectListResponse> {
  const where = buildProjectWhere(filters);
  const [total, rows] = await Promise.all([
    db.project.count({ where }),
    db.project.findMany({
      where,
      include: projectWithOwnerInclude,
      // Cards from authors first, then projects found on GitHub.
      orderBy: [{ source: "asc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
  ]);
  return {
    items: rows.map(toProjectSummary),
    total,
    page: filters.page,
    limit: filters.limit,
  };
}

export async function getProjectBySlug(slug: string): Promise<ProjectDetail | null> {
  const project = await db.project.findFirst({
    where: { slug, published: true },
    include: projectWithOwnerInclude,
  });
  return project ? toProjectDetail(project) : null;
}

/** A project as its owner sees it — drafts included. `null` if missing or not theirs. */
export async function getOwnedProject(
  ownerId: string,
  slug: string,
): Promise<ProjectDetail | null> {
  const project = await db.project.findFirst({
    where: { slug, ownerId },
    include: projectWithOwnerInclude,
  });
  return project ? toProjectDetail(project) : null;
}

export async function listOwnerProjects(
  ownerId: string,
  options: { includeDrafts?: boolean } = {},
): Promise<ProjectDetail[]> {
  const rows = await db.project.findMany({
    where: { ownerId, ...(options.includeDrafts ? {} : { published: true }) },
    include: projectWithOwnerInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toProjectDetail);
}

export interface TaxonomyCounts {
  categories: Map<string, number>;
  subcategories: Map<string, number>;
}

/** Counts each published project once per category and per subcategory. Pure — unit-tested. */
export function countTaxonomy(
  rows: readonly { subcategories: readonly string[] }[],
): TaxonomyCounts {
  const categories = new Map<string, number>();
  const subcategories = new Map<string, number>();
  for (const row of rows) {
    const seenCategories = new Set<string>();
    for (const slug of new Set(row.subcategories)) {
      subcategories.set(slug, (subcategories.get(slug) ?? 0) + 1);
      const category = getCategoryOfSubcategory(slug);
      if (category) seenCategories.add(category.slug);
    }
    for (const slug of seenCategories) categories.set(slug, (categories.get(slug) ?? 0) + 1);
  }
  return { categories, subcategories };
}

/** Project counts for the category browser. */
export async function catalogueTaxonomyCounts(): Promise<TaxonomyCounts> {
  const rows = await db.project.findMany({
    where: { published: true },
    select: { subcategories: true },
  });
  return countTaxonomy(rows);
}

/** Picks `base`, or `base-2`, `base-3`, ... — the first candidate not present in `taken`. */
export function nextFreeSlug(base: string, taken: ReadonlySet<string>): string {
  const root = base || "projekt";
  if (!taken.has(root)) return root;
  for (let i = 2; i < 10_000; i += 1) {
    const candidate = `${root}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${root}-${Date.now()}`;
}

async function uniqueProjectSlug(title: string, repoFullName: string): Promise<string> {
  const base = slugify(title) || slugify(repoFullName.replace("/", "-"));
  const existing = await db.project.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  return nextFreeSlug(base, new Set(existing.map((row) => row.slug)));
}

export type PublishProjectInput = z.infer<typeof createProjectSchema>;

/** True when the signed-in author is the GitHub owner of a harvested project and may claim it. */
export function canClaimHarvested(
  authorGithubLogin: string | null | undefined,
  project: { source: "AUTHOR" | "GITHUB"; githubOwnerLogin: string | null; repoFullName: string },
): boolean {
  if (project.source !== "GITHUB" || !authorGithubLogin) return false;
  const owner = project.githubOwnerLogin ?? project.repoFullName.split("/")[0] ?? "";
  return owner.toLowerCase() === authorGithubLogin.toLowerCase();
}

/**
 * Publishes an author's project. If the same repository was harvested from GitHub and the author
 * owns it on GitHub, the harvested card is claimed (updated in place) instead of duplicated.
 */
export async function publishProject(
  ownerId: string,
  input: PublishProjectInput,
): Promise<ProjectDetail> {
  const embedding = await getAiProvider().embed(projectEmbeddingText(input), "RETRIEVAL_DOCUMENT");
  const vectorLiteral = toPgVectorLiteral(embedding);

  const [author, harvested] = await Promise.all([
    db.user.findUnique({ where: { id: ownerId }, select: { githubLogin: true } }),
    db.project.findFirst({
      where: {
        source: "GITHUB",
        repoFullName: { equals: input.repoFullName, mode: "insensitive" },
      },
      select: {
        id: true,
        source: true,
        githubOwnerLogin: true,
        repoFullName: true,
        published: true,
      },
    }),
  ]);
  const claim = harvested && canClaimHarvested(author?.githubLogin, harvested) ? harvested : null;

  const data = {
    ownerId,
    source: "AUTHOR" as const,
    repoUrl: input.repoUrl,
    repoFullName: input.repoFullName,
    title: input.title,
    summary: input.summary,
    tags: input.tags,
    subcategories: input.subcategories,
    audiences: input.audiences,
    stack: input.stack,
    readiness: input.readiness,
    licence: input.licence,
    mode: input.mode,
    whatWorks: input.whatWorks,
    whatMissing: input.whatMissing,
    linkedinText: input.linkedinText,
    description: input.description,
    requirements: input.requirements,
    videoUrl: input.videoUrl,
    demoUrl: input.demoUrl,
    // A claimed card was already public — keep it visible while the author improves it.
    published: input.published || Boolean(claim?.published),
  };

  const slug = claim ? undefined : await uniqueProjectSlug(input.title, input.repoFullName);
  const project = await db.$transaction(async (tx) => {
    const saved = claim
      ? await tx.project.update({
          where: { id: claim.id },
          data,
          include: projectWithOwnerInclude,
        })
      : await tx.project.create({
          data: { ...data, slug: slug ?? "projekt" },
          include: projectWithOwnerInclude,
        });
    await tx.$executeRaw`
      UPDATE "Project" SET "embedding" = ${vectorLiteral}::vector WHERE "id" = ${saved.id}
    `;
    return saved;
  });

  return toProjectDetail(project);
}

export type ClaimResult =
  { ok: true; slug: string } | { ok: false; status: 403 | 404; error: string };

/**
 * Lets the GitHub owner of a harvested repository take over its card (to add photos,
 * a description and choose how to hand it over). Re-uses the card in place: same slug.
 */
export async function claimHarvestedProject(ownerId: string, slug: string): Promise<ClaimResult> {
  const [author, project] = await Promise.all([
    db.user.findUnique({ where: { id: ownerId }, select: { githubLogin: true } }),
    db.project.findFirst({
      where: { slug, source: "GITHUB" },
      select: { id: true, slug: true, source: true, githubOwnerLogin: true, repoFullName: true },
    }),
  ]);
  if (!project) return { ok: false, status: 404, error: "Nie znaleziono projektu." };
  if (!canClaimHarvested(author?.githubLogin, project)) {
    return {
      ok: false,
      status: 403,
      error: "Kartę może przejąć tylko właściciel repozytorium na GitHubie.",
    };
  }
  await db.project.update({
    where: { id: project.id },
    data: { ownerId, source: "AUTHOR" },
  });
  return { ok: true, slug: project.slug };
}

const EMBEDDING_FIELDS = [
  "title",
  "summary",
  "tags",
  "subcategories",
  "audiences",
  "whatWorks",
  "stack",
] as const;

/**
 * Updates the owner's project. Returns null when it does not exist or belongs to someone else.
 * Re-embeds only when a field used for semantic search changed.
 */
export async function updateProject(
  ownerId: string,
  slug: string,
  input: UpdateProjectInput,
): Promise<ProjectDetail | null> {
  const existing = await db.project.findFirst({ where: { slug, ownerId } });
  if (!existing) return null;

  const updated = await db.project.update({
    where: { id: existing.id },
    data: input,
    include: projectWithOwnerInclude,
  });

  if (EMBEDDING_FIELDS.some((field) => input[field] !== undefined)) {
    try {
      const embedding = await getAiProvider().embed(
        projectEmbeddingText(updated),
        "RETRIEVAL_DOCUMENT",
      );
      await db.$executeRaw`
        UPDATE "Project" SET "embedding" = ${toPgVectorLiteral(embedding)}::vector WHERE "id" = ${updated.id}
      `;
    } catch (error) {
      // The edit is saved; search keeps the previous vector until the next successful edit.
      console.warn("Re-embedding failed:", error instanceof Error ? error.message : error);
    }
  }

  return toProjectDetail(updated);
}
