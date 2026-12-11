/** Read side: the public catalogue, project pages, owner listings and taxonomy counts. */
import type { Prisma } from "@prisma/client";
import type { ProjectDetail, ProjectListResponse } from "../api-types";
import { db } from "../db";
import { spdxIdsForFilter, type LicenceFilter } from "../licences";
import { getCategory, getCategoryOfSubcategory } from "../taxonomy";
import type { ProjectListQuery } from "../validation";
import { projectWithOwnerInclude, toProjectDetail, toProjectSummary } from "./mapping";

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

/** Builds the Prisma filter for the public catalogue. Pure, so it is unit-tested directly. */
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
