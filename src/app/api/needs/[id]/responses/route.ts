import { NextResponse, type NextRequest } from "next/server";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  readJsonBody,
  UNAUTHORIZED_MESSAGE,
  validationError,
} from "@/server/http";
import { respondToNeed } from "@/server/needs";
import { getCurrentAuthor } from "@/server/session";
import { createNeedResponseSchema } from "@/server/validation";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/needs/[id]/responses">) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = createNeedResponseSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const { id } = await ctx.params;
  const result = await respondToNeed(author.id, id, parsed.data);
  if (!result.ok) return jsonError(result.status, result.error);
  return NextResponse.json(result.response, { status: 201 });
}
