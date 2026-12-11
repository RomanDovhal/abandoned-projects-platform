import { AUDIENCES } from "./audiences";
import { CATEGORIES } from "./categories";
import { MAX_AUDIENCES, MAX_PROJECT_SUBCATEGORIES } from "./types";

const POLISH_MAP: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
};

export function normalizeForKeywords(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (char) => POLISH_MAP[char] ?? char)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

function keywordHits(normalized: string, keywords: readonly string[]): number {
  let hits = 0;
  for (const keyword of keywords) {
    // Stem match: the keyword must start a word ("rezerwac" matches "rezerwacji"). A keyword
    // ending with a space must also end the word ("kot " matches "kot" but not "Kotlin").
    const core = normalizeForKeywords(keyword).trim();
    if (!core) continue;
    const needle = keyword.endsWith(" ") ? ` ${core} ` : ` ${core}`;
    if (normalized.includes(needle)) hits += core.includes(" ") ? 2 : 1;
  }
  return hits;
}

export interface TaxonomyGuess {
  subcategories: string[];
  audiences: string[];
}

/**
 * Deterministic keyword classifier: ranks subcategories/audiences by stem hits.
 * Used by the mock AI provider, as a fallback when the AI is unavailable, and for needs.
 */
export function classifyText(
  text: string,
  maxSubcategories: number = MAX_PROJECT_SUBCATEGORIES,
  maxAudiences: number = MAX_AUDIENCES,
): TaxonomyGuess {
  const normalized = normalizeForKeywords(text);
  const rank = <T extends { slug: string; keywords: readonly string[] }>(items: readonly T[]) =>
    items
      .map((item, order) => ({
        slug: item.slug,
        hits: keywordHits(normalized, item.keywords),
        order,
      }))
      .filter((entry) => entry.hits > 0)
      .sort((a, b) => b.hits - a.hits || a.order - b.order);

  const subs = rank(CATEGORIES.flatMap((category) => category.subcategories));
  return {
    subcategories: subs.slice(0, maxSubcategories).map((entry) => entry.slug),
    audiences: rank(AUDIENCES)
      .slice(0, maxAudiences)
      .map((entry) => entry.slug),
  };
}
