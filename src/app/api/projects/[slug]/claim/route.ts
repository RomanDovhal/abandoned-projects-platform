import { NextResponse } from "next/server";
import { jsonError, UNAUTHORIZED_MESSAGE } from "@/server/http";
import { claimHarvestedProject } from "@/server/projects";
import { getCurrentAuthor } from "@/server/session";

/** The repository owner takes over a card that Abandoned Projects found on GitHub. */
export async function POST(_request: Request, ctx: RouteContext<"/api/projects/[slug]/claim">) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);
  const { slug } = await ctx.params;
  const result = await claimHarvestedProject(author.id, slug);
  if (!result.ok) return jsonError(result.status, result.error);
  return NextResponse.json({ slug: result.slug });
}
