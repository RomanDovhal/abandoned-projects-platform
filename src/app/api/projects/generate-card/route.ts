import { NextResponse } from "next/server";
import { getAuthorGitHubToken } from "@/server/auth";
import { generateProjectCard } from "@/server/cards";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  readJsonBody,
  UNAUTHORIZED_MESSAGE,
  validationError,
} from "@/server/http";
import { getCurrentAuthor } from "@/server/session";
import { generateCardRequestSchema } from "@/server/validation";

export async function POST(request: Request) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = generateCardRequestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const token = (await getAuthorGitHubToken(author.id)) ?? undefined;
    const card = await generateProjectCard(parsed.data.repoFullName, token);
    return NextResponse.json(card);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Nie znaleziono")) return jsonError(404, message);
    if (message.startsWith("Abandoned Projects obsługuje")) return jsonError(400, message);
    console.warn("Card generation failed:", message || error);
    return jsonError(502, "Nie udało się wygenerować karty projektu. Spróbuj ponownie za chwilę.");
  }
}
