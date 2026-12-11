import { NextResponse } from "next/server";
import type { ChatResponse } from "@/server/api-types";
import { runChatTurn } from "@/server/assistant";
import { jsonError, MALFORMED_BODY_MESSAGE, readJsonBody, validationError } from "@/server/http";
import { enforceAnonymousGuard } from "@/server/security/anti-spam";
import { chatRequestSchema } from "@/server/validation";

/** One turn with the seeker assistant (anonymous: honeypot + per-IP rate limit). */
export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const honeypot = (body as { website?: unknown } | null)?.website;
  const guard = enforceAnonymousGuard(request.headers, "chat", honeypot, { limit: 40 });
  if (!guard.ok) return jsonError(guard.status, guard.error);

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    return NextResponse.json<ChatResponse>(await runChatTurn(parsed.data.messages));
  } catch (error) {
    console.error("Chat failed:", error instanceof Error ? error.message : error);
    return jsonError(502, "Asystent jest chwilowo niedostępny. Spróbuj ponownie za chwilę.");
  }
}
