import { NextResponse } from "next/server";
import type { ProjectMediaList } from "@/server/api-types";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  readJsonBody,
  UNAUTHORIZED_MESSAGE,
  validationError,
} from "@/server/http";
import { deleteProjectMedia, updateProjectMedia } from "@/server/media";
import { getCurrentAuthor } from "@/server/session";
import { updateMediaSchema } from "@/server/validation";

type Ctx = RouteContext<"/api/projects/[slug]/media/[id]">;

export async function PATCH(request: Request, ctx: Ctx) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);
  const { slug, id } = await ctx.params;
  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = updateMediaSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const result = await updateProjectMedia(author.id, slug, id, parsed.data);
  if (!result.ok) return jsonError(result.status, result.error);
  return NextResponse.json<ProjectMediaList>({ items: result.value });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);
  const { slug, id } = await ctx.params;
  const result = await deleteProjectMedia(author.id, slug, id);
  if (!result.ok) return jsonError(result.status, result.error);
  return NextResponse.json<ProjectMediaList>({ items: result.value });
}
