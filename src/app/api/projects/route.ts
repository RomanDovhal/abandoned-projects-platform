import { NextResponse, type NextRequest } from "next/server";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  readJsonBody,
  UNAUTHORIZED_MESSAGE,
  validationError,
} from "@/server/http";
import { listProjects, publishProject } from "@/server/projects";
import { getCurrentAuthor } from "@/server/session";
import { createProjectSchema, projectListQuerySchema } from "@/server/validation";

export async function GET(request: NextRequest) {
  const filters = projectListQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );
  return NextResponse.json(await listProjects(filters));
}

export async function POST(request: Request) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);

  const body = await readJsonBody(request);
  if (body === undefined) return jsonError(400, MALFORMED_BODY_MESSAGE);
  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const project = await publishProject(author.id, parsed.data);
  return NextResponse.json(project, { status: 201 });
}
