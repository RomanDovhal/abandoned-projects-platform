/** Write side: publishing, claiming harvested projects and editing with re-embedding. */
import type { ProjectDetail } from "../api-types";
import { getAiProvider } from "../ai";
import { db, toPgVectorLiteral } from "../db";
import { projectEmbeddingText } from "../embedding-text";
import type { z } from "zod";
import { slugify, type createProjectSchema, type UpdateProjectInput } from "../validation";
import { projectWithOwnerInclude, toProjectDetail } from "./mapping";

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
