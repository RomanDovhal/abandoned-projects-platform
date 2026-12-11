import { NextResponse, type NextRequest } from "next/server";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  NOT_FOUND_MESSAGE,
  readJsonBody,
  UNAUTHORIZED_MESSAGE,
  validationError,
} from "@/server/http";
import { updateInboxStatus } from "@/server/requests";
import { getCurrentAuthor } from "@/server/session";
import { updateRequestStatusSchema } from "@/server/validation";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/inbox/[id]">) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = updateRequestStatusSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const { id } = await ctx.params;
  const updated = await updateInboxStatus(author.id, id, parsed.data.status);
  if (!updated) return jsonError(404, NOT_FOUND_MESSAGE);
  return NextResponse.json(updated);
}
