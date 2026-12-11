/**
 * Abandoned Projects' fixed taxonomy — the single source of truth for categorising projects and needs.
 *
 * - Categories → subcategories describe WHAT a tool does (authors pick 1–3 subcategories).
 * - Audiences describe WHO it is for (0–4).
 *
 * Slugs are stable identifiers stored in the database; never rename one without a data migration.
 * `keywords` are diacritic-free word stems (Polish + English) used by the deterministic classifier
 * (mock AI + fallback) and to explain matches. `github` holds an English GitHub Search phrase used
 * when harvesting public repositories for that subcategory.
 */

export { AUDIENCES } from "./audiences";
export { CATEGORIES } from "./categories";
export { classifyText, normalizeForKeywords, type TaxonomyGuess } from "./classify";
export * from "./lookup";
export * from "./types";
