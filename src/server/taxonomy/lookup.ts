import { AUDIENCES } from "./audiences";
import { CATEGORIES } from "./categories";
import type { Audience, Category, Subcategory } from "./types";

const SUBCATEGORY_INDEX = new Map<string, { sub: Subcategory; category: Category }>(
  CATEGORIES.flatMap((category) =>
    category.subcategories.map((sub) => [sub.slug, { sub, category }] as const),
  ),
);
const CATEGORY_INDEX = new Map(CATEGORIES.map((category) => [category.slug, category]));
const AUDIENCE_INDEX = new Map(AUDIENCES.map((audience) => [audience.slug, audience]));

export const SUBCATEGORY_SLUGS: readonly string[] = [...SUBCATEGORY_INDEX.keys()];
export const AUDIENCE_SLUGS: readonly string[] = AUDIENCES.map((audience) => audience.slug);
export const CATEGORY_SLUGS: readonly string[] = CATEGORIES.map((category) => category.slug);

export function isSubcategorySlug(slug: string): boolean {
  return SUBCATEGORY_INDEX.has(slug);
}
export function isAudienceSlug(slug: string): boolean {
  return AUDIENCE_INDEX.has(slug);
}
export function getCategory(slug: string): Category | undefined {
  return CATEGORY_INDEX.get(slug);
}
export function getSubcategory(slug: string): Subcategory | undefined {
  return SUBCATEGORY_INDEX.get(slug)?.sub;
}
export function getCategoryOfSubcategory(slug: string): Category | undefined {
  return SUBCATEGORY_INDEX.get(slug)?.category;
}
export function getAudience(slug: string): Audience | undefined {
  return AUDIENCE_INDEX.get(slug);
}
export function subcategoryName(slug: string): string {
  return getSubcategory(slug)?.name ?? slug;
}
export function audienceName(slug: string): string {
  return getAudience(slug)?.name ?? slug;
}

/** Keeps known slugs only, de-duplicated, in the given order, capped at `max`. */
export function sanitizeSlugs(
  values: readonly string[] | undefined,
  isKnown: (slug: string) => boolean,
  max: number,
): string[] {
  const out: string[] = [];
  for (const value of values ?? []) {
    const slug = value.trim();
    if (isKnown(slug) && !out.includes(slug)) out.push(slug);
    if (out.length >= max) break;
  }
  return out;
}

/** The taxonomy as a compact prompt section for the AI (slug — name). */
export function taxonomyPromptSection(): string {
  const categories = CATEGORIES.map(
    (category) =>
      `${category.name}:\n${category.subcategories.map((sub) => `  - ${sub.slug} — ${sub.name}`).join("\n")}`,
  ).join("\n");
  const audiences = AUDIENCES.map((audience) => `  - ${audience.slug} — ${audience.name}`).join(
    "\n",
  );
  return `PODKATEGORIE (co robi narzędzie):\n${categories}\n\nODBIORCY (dla kogo):\n${audiences}`;
}
