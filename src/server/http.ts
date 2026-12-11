import { NextResponse } from "next/server";
import type { z } from "zod";
import type { ErrorResponse } from "./api-types";

export function jsonError(
  status: number,
  error: string,
  details?: Record<string, unknown>,
): NextResponse<ErrorResponse> {
  return NextResponse.json(details ? { error, details } : { error }, { status });
}

/** Maps Zod issues to `{ fieldPath: firstMessage }` so forms can show per-field Polish errors. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    if (!(key in fields)) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export function validationError(error: z.ZodError): NextResponse<ErrorResponse> {
  const fields = zodFieldErrors(error);
  const first = Object.values(fields)[0] ?? "Nieprawidłowe dane formularza.";
  return jsonError(400, first, { fields });
}

/** Parses a JSON request body; returns `undefined` for malformed JSON instead of throwing. */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return (await request.json()) as unknown;
  } catch {
    return undefined;
  }
}

export const UNAUTHORIZED_MESSAGE = "Zaloguj się przez GitHub, aby kontynuować.";
export const NOT_FOUND_MESSAGE = "Nie znaleziono zasobu.";
export const MALFORMED_BODY_MESSAGE = "Nieprawidłowy format zapytania (oczekiwano JSON).";
