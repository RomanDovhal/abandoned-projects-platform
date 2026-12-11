import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import type { PublicNeed, PublicNeedResponse } from "./api-types";
import { getAiProvider } from "./ai";
import { db, toPgVectorLiteral } from "./db";
import { needEmbeddingText } from "./embedding-text";
import { publicAuthorSelect, toPublicAuthor } from "./projects";
import { classifyText, getCategory } from "./taxonomy";
import type { createNeedResponseSchema, createNeedSchema, NeedListQuery } from "./validation";

// `contactEmail` is deliberately never selected: the board is text-only (D-02).
const publicNeedSelect = {
  id: true,
  title: true,
  description: true,
  tags: true,
  subcategories: true,
  audiences: true,
  status: true,
  createdAt: true,
  responses: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      message: true,
      repoUrl: true,
      createdAt: true,
      author: { select: publicAuthorSelect },
      project: { select: { slug: true, title: true, published: true } },
    },
  },
} satisfies Prisma.NeedSelect;

type PublicNeedRow = Prisma.NeedGetPayload<{ select: typeof publicNeedSelect }>;
type PublicNeedResponseRow = PublicNeedRow["responses"][number];

export function toPublicNeedResponse(row: PublicNeedResponseRow): PublicNeedResponse {
  const project = row.project?.published ? row.project : null;
  return {
    id: row.id,
    message: row.message,
    projectSlug: project?.slug ?? null,
    projectTitle: project?.title ?? null,
    repoUrl: row.repoUrl,
    author: toPublicAuthor(row.author),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toPublicNeed(row: PublicNeedRow): PublicNeed {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    tags: row.tags,
    subcategories: row.subcategories,
    audiences: row.audiences,
    status: row.status,
    responseCount: row.responses.length,
    responses: row.responses.map(toPublicNeedResponse),
    createdAt: row.createdAt.toISOString(),
  };
}

export function buildNeedWhere(filters: Partial<NeedListQuery>): Prisma.NeedWhereInput {
  const where: Prisma.NeedWhereInput = { status: "OPEN" };
  if (filters.tag) where.tags = { has: filters.tag };
  const category = filters.category ? getCategory(filters.category) : undefined;
  if (category) {
    where.subcategories = { hasSome: category.subcategories.map((sub) => sub.slug) };
  }
  if (filters.audience) where.audiences = { has: filters.audience };
  return where;
}

export async function listOpenNeeds(filters: Partial<NeedListQuery> = {}): Promise<PublicNeed[]> {
  const rows = await db.need.findMany({
    where: buildNeedWhere(filters),
    select: publicNeedSelect,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toPublicNeed);
}

export type CreateNeedInput = z.infer<typeof createNeedSchema>;

export async function createNeed(input: CreateNeedInput): Promise<PublicNeed> {
  const tags = [...new Set(input.tags.map((tag) => tag.toLowerCase()))];
  // Seekers may skip the category pickers — classify the text so the need is still findable.
  const guess = classifyText(`${input.title}\n${input.description}`);
  const subcategories = input.subcategories?.length ? input.subcategories : guess.subcategories;
  const audiences = input.audiences?.length ? input.audiences : guess.audiences;
  const created = await db.need.create({
    data: {
      title: input.title,
      description: input.description,
      tags,
      subcategories,
      audiences,
      contactEmail: input.contactEmail ?? null,
    },
    select: publicNeedSelect,
  });

  try {
    const embedding = await getAiProvider().embed(
      needEmbeddingText({ ...input, tags, subcategories, audiences }),
      "RETRIEVAL_DOCUMENT",
    );
    const vectorLiteral = toPgVectorLiteral(embedding);
    await db.$executeRaw`
      UPDATE "Need" SET "embedding" = ${vectorLiteral}::vector WHERE "id" = ${created.id}
    `;
  } catch (error) {
    // The board works without the embedding; it only enables future need ↔ project matching.
    console.warn("Need embedding failed:", error instanceof Error ? error.message : error);
  }

  return toPublicNeed(created);
}

export type CreateNeedResponseInput = z.infer<typeof createNeedResponseSchema>;

export type RespondToNeedResult =
  { ok: true; response: PublicNeedResponse } | { ok: false; status: 400 | 404; error: string };

/** Records an author's „Mam rozwiązanie” — a linked project must be the author's own. */
export async function respondToNeed(
  authorId: string,
  needId: string,
  input: CreateNeedResponseInput,
): Promise<RespondToNeedResult> {
  const need = await db.need.findFirst({
    where: { id: needId, status: "OPEN" },
    select: { id: true },
  });
  if (!need) return { ok: false, status: 404, error: "Nie znaleziono otwartej potrzeby." };

  let projectRepoUrl: string | null = null;
  if (input.projectId) {
    const project = await db.project.findFirst({
      where: { id: input.projectId, ownerId: authorId, published: true },
      select: { repoUrl: true },
    });
    if (!project) {
      return {
        ok: false,
        status: 400,
        error: "Możesz wskazać tylko jeden ze swoich opublikowanych projektów.",
      };
    }
    projectRepoUrl = project.repoUrl;
  }

  const created = await db.needResponse.create({
    data: {
      needId: need.id,
      authorId,
      projectId: input.projectId ?? null,
      repoUrl: input.repoUrl ?? projectRepoUrl,
      message: input.message,
    },
    select: publicNeedSelect.responses.select,
  });

  return { ok: true, response: toPublicNeedResponse(created) };
}
