const DATE_FORMAT = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Warsaw",
});

const DATE_TIME_FORMAT = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Warsaw",
});

export function formatDate(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return DATE_TIME_FORMAT.format(new Date(iso));
}

/** "a, b ,, c" → ["a", "b", "c"], de-duplicated case-insensitively, order kept. */
export function splitCommaList(value: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const raw of value.split(",")) {
    const item = raw.trim();
    const key = item.toLowerCase();
    if (item && !seen.has(key)) {
      seen.add(key);
      items.push(item);
    }
  }
  return items;
}

/** One item per non-empty line, with leading list markers ("-", "•", "*") stripped. */
export function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
}

/**
 * Accepts "owner/name", "github.com/owner/name" or a full GitHub URL (optionally with `.git`
 * or a trailing path) and returns "owner/name", or `null` if it is not a GitHub repository.
 */
export function parseRepoFullName(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  const withoutHost = value
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?github\.com\//i, "")
    .replace(/[?#].*$/, "");
  const [owner, rawName] = withoutHost.split("/");
  const name = rawName?.replace(/\.git$/i, "");
  if (!owner || !name) return null;
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(name)) return null;
  if (value.includes("://") && !/^https?:\/\/(www\.)?github\.com\//i.test(value)) return null;
  return `${owner}/${name}`;
}

/** Percentage label for a 0–1 similarity score. */
export function formatScore(score: number): string {
  return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}%`;
}

/** Builds a query string, dropping empty values (used for catalogue filters and pagination). */
export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}
