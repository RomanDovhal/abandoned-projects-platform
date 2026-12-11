import { NextResponse, type NextRequest } from "next/server";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  NOT_FOUND_MESSAGE,
  readJsonBody,
  UNAUTHORIZED_MESSAGE,
  validationError,
} from "@/server/http";
import { getProjectBySlug, updateProject } from "@/server/projects";
import { getCurrentAuthor } from "@/server/session";
import { updateProjectSchema } from "@/server/validation";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/projects/[slug]">) {
  const { slug } = await ctx.params;
  const project = await getProjectBySlug(slug);
  if (!project) return jsonError(404, NOT_FOUND_MESSAGE);
  return NextResponse.json(project);
}

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/projects/[slug]">) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);
  const { slug } = await ctx.params;

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const project = await updateProject(author.id, slug, parsed.data);
  if (!project) return jsonError(404, NOT_FOUND_MESSAGE);
  return NextResponse.json(project);
}
