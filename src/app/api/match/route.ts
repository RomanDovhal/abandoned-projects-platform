import { NextResponse } from "next/server";
import { jsonError, MALFORMED_BODY_MESSAGE, readJsonBody, validationError } from "@/server/http";
import type { MatchFilters } from "@/server/api-types";
import { matchProjects } from "@/server/matching";
import { enforceAnonymousGuard } from "@/server/security/anti-spam";
import { matchRequestSchema } from "@/server/validation";

export async function POST(request: Request) {
  const guard = enforceAnonymousGuard(request.headers, "match", undefined, { limit: 30 });
  if (!guard.ok) return jsonError(guard.status, guard.error);

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = matchRequestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    return NextResponse.json(
      await matchProjects(parsed.data.query, parsed.data.filters as MatchFilters),
    );
  } catch (error) {
    console.error("Matching failed:", error instanceof Error ? error.message : error);
    return jsonError(502, "Wyszukiwanie jest chwilowo niedostępne. Spróbuj ponownie za chwilę.");
  }
}
