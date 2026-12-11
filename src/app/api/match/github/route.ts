import { NextResponse } from "next/server";
import type { GitHubDiscoveryResponse } from "@/server/api-types";
import { discoverOnGitHub } from "@/server/discovery";
import { jsonError, MALFORMED_BODY_MESSAGE, readJsonBody, validationError } from "@/server/http";
import { enforceAnonymousGuard } from "@/server/security/anti-spam";
import { matchRequestSchema } from "@/server/validation";

/** Live GitHub search for a need the catalogue does not cover well (AI-carded, licence-checked). */
export async function POST(request: Request) {
  // Each call may card a few repositories with AI — a tighter limit than plain matching.
  const guard = enforceAnonymousGuard(request.headers, "discover", undefined, { limit: 10 });
  if (!guard.ok) return jsonError(guard.status, guard.error);

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = matchRequestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    return NextResponse.json<GitHubDiscoveryResponse>(await discoverOnGitHub(parsed.data.query));
  } catch (error) {
    console.error("GitHub discovery failed:", error instanceof Error ? error.message : error);
    return jsonError(502, "Wyszukiwanie na GitHubie jest chwilowo niedostępne.");
  }
}
