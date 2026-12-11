import { pl } from "@/features/i18n/pl";

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; fields: Record<string, string> };

/** Reads `{ error, details: { fields } }` error bodies produced by `src/server/http.ts`. */
export function parseApiError(
  status: number,
  body: unknown,
): { error: string; fields: Record<string, string> } {
  if (body && typeof body === "object") {
    const record = body as { error?: unknown; details?: { fields?: unknown } };
    const fields =
      record.details?.fields && typeof record.details.fields === "object"
        ? Object.fromEntries(
            Object.entries(record.details.fields as Record<string, unknown>).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string",
            ),
          )
        : {};
    if (typeof record.error === "string" && record.error) {
      return { error: record.error, fields };
    }
  }
  return { error: status === 401 ? pl.auth.signIn : pl.errors.generic, fields: {} };
}

export async function requestJson<T>(
  url: string,
  init: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
    const body: unknown = await response.json().catch(() => null);
    if (response.ok) return { ok: true, status: response.status, data: body as T };
    return { ok: false, status: response.status, ...parseApiError(response.status, body) };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return { ok: false, status: 0, error: pl.errors.generic, fields: {} };
  }
}
