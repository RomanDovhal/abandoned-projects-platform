import { NextResponse, type NextRequest } from "next/server";
import type { RepoListResponse } from "@/server/api-types";
import { getAuthorGitHubToken } from "@/server/auth";
import { listAuthorRepos } from "@/server/github/client";
import { jsonError, UNAUTHORIZED_MESSAGE } from "@/server/http";
import { getCurrentAuthor } from "@/server/session";

export async function GET(request: NextRequest) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);

  const token = await getAuthorGitHubToken(author.id);
  if (!token) {
    // e.g. the local demo login: no OAuth token, so the author pastes a public repo instead.
    return NextResponse.json<RepoListResponse>({ repos: [] });
  }

  try {
    const q = request.nextUrl.searchParams.get("q") ?? undefined;
    const repos = await listAuthorRepos(token, q);
    return NextResponse.json<RepoListResponse>({ repos });
  } catch (error) {
    console.warn("GitHub repo listing failed:", error instanceof Error ? error.message : error);
    return jsonError(502, "Nie udało się pobrać repozytoriów z GitHuba. Spróbuj ponownie.");
  }
}
