import { describe, expect, it, vi } from "vitest";
import {
  fetchReadme,
  GitHubRateLimitError,
  inspectPublicRepo,
  listAuthorRepos,
  searchRepositories,
} from "@/server/github/client";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

const base64 = (text: string) => Buffer.from(text, "utf8").toString("base64");

const apiRepo = {
  id: 1,
  full_name: "marek-dev/salonbook",
  name: "salonbook",
  html_url: "https://github.com/marek-dev/salonbook",
  description: "Kalendarz wizyt",
  language: "TypeScript",
  stargazers_count: 12,
  updated_at: "2026-11-01T10:00:00Z",
  pushed_at: "2026-10-30T10:00:00Z",
  default_branch: "main",
  owner: { login: "marek-dev", avatar_url: "https://avatars.example/marek" },
  private: false,
  topics: ["booking"],
  license: { spdx_id: "MIT" },
};

/** Routes fetch calls by URL suffix; unknown URLs return 404. */
function router(routes: Record<string, () => Response>): typeof fetch {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const match = Object.keys(routes)
      .sort((a, b) => b.length - a.length)
      .find((suffix) => url.endsWith(suffix));
    return match ? routes[match]!() : json({ message: "Not Found" }, 404);
  }) as unknown as typeof fetch;
}

describe("listAuthorRepos", () => {
  it("sends the token and keeps only public repositories", async () => {
    const fetchImpl = vi.fn(async () =>
      json([apiRepo, { ...apiRepo, id: 2, full_name: "marek-dev/secret", private: true }]),
    ) as unknown as typeof fetch;

    const repos = await listAuthorRepos("token-123", undefined, fetchImpl);

    expect(repos.map((repo) => repo.fullName)).toEqual(["marek-dev/salonbook"]);
    expect(repos[0]?.licence).toBe("MIT");
    const init = vi.mocked(fetchImpl).mock.calls[0]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer token-123");
  });

  it("filters by name or description and drops unknown licences", async () => {
    const fetchImpl = (async () =>
      json([
        { ...apiRepo, license: { spdx_id: "NOASSERTION" } },
        { ...apiRepo, id: 3, full_name: "marek-dev/todo", description: "Lista zadań" },
      ])) as unknown as typeof fetch;

    const repos = await listAuthorRepos("t", "  KALENDARZ ", fetchImpl);

    expect(repos).toHaveLength(1);
    expect(repos[0]?.licence).toBeNull();
  });

  it("throws on API errors", async () => {
    const fetchImpl = (async () => json({}, 401)) as unknown as typeof fetch;

    await expect(listAuthorRepos("bad", undefined, fetchImpl)).rejects.toThrow("401");
  });
});

describe("inspectPublicRepo", () => {
  it("collects metadata, the README, the file tree and known manifests", async () => {
    const fetchImpl = router({
      "/repos/marek-dev/salonbook": () => json(apiRepo),
      "/readme": () => json({ content: base64("# SalonBook\nKalendarz"), encoding: "base64" }),
      "/contents": () =>
        json([
          { name: "src", path: "src", type: "dir" },
          { name: "package.json", path: "package.json", type: "file" },
        ]),
      "/contents/package.json": () =>
        json({ content: base64('{"name":"salonbook"}'), encoding: "base64" }),
    });

    const repo = await inspectPublicRepo("marek-dev/salonbook", undefined, fetchImpl);

    expect(repo).toMatchObject({
      fullName: "marek-dev/salonbook",
      ownerLogin: "marek-dev",
      licence: "MIT",
      topics: ["booking"],
      readme: "# SalonBook\nKalendarz",
      fileTree: ["src/", "package.json"],
      manifests: { "package.json": '{"name":"salonbook"}' },
    });
  });

  it("works without a README or file listing", async () => {
    const fetchImpl = router({ "/repos/marek-dev/salonbook": () => json(apiRepo) });

    const repo = await inspectPublicRepo("marek-dev/salonbook", undefined, fetchImpl);

    expect(repo.readme).toBe("");
    expect(repo.fileTree).toEqual([]);
  });

  it("rejects missing and private repositories", async () => {
    await expect(inspectPublicRepo("marek-dev/none", undefined, router({}))).rejects.toThrow(
      "Nie znaleziono",
    );
    const privateRepo = router({
      "/repos/marek-dev/salonbook": () => json({ ...apiRepo, private: true }),
    });
    await expect(inspectPublicRepo("marek-dev/salonbook", undefined, privateRepo)).rejects.toThrow(
      "publiczne",
    );
  });
});

describe("searchRepositories", () => {
  it("maps search results and passes the sort order", async () => {
    const fetchImpl = vi.fn(async () =>
      json({ items: [{ ...apiRepo, archived: false, fork: false }] }),
    ) as unknown as typeof fetch;

    const [repo] = await searchRepositories("kalendarz", { sort: "stars", perPage: 5 }, fetchImpl);

    const url = String(vi.mocked(fetchImpl).mock.calls[0]?.[0]);
    expect(url).toContain("sort=stars");
    expect(url).toContain("per_page=5");
    expect(repo).toMatchObject({
      fullName: "marek-dev/salonbook",
      defaultBranch: "main",
      fork: false,
    });
  });

  it("raises a rate-limit error with the reset time", async () => {
    const fetchImpl = (async () =>
      json({}, 403, { "x-ratelimit-reset": "1800000000" })) as unknown as typeof fetch;

    const error = await searchRepositories("kalendarz", {}, fetchImpl).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GitHubRateLimitError);
    expect((error as GitHubRateLimitError).resetAt?.toISOString()).toBe("2027-01-15T08:00:00.000Z");
  });

  it("throws on other API errors", async () => {
    const fetchImpl = (async () => json({}, 500)) as unknown as typeof fetch;

    await expect(searchRepositories("kalendarz", {}, fetchImpl)).rejects.toThrow("500");
  });
});

describe("fetchReadme", () => {
  it("asks for the raw README and trims it", async () => {
    const fetchImpl = vi.fn(async () => new Response("x".repeat(5_000))) as unknown as typeof fetch;

    const readme = await fetchReadme("marek-dev/salonbook", "t", fetchImpl);

    expect(readme).toHaveLength(4_000);
    const init = vi.mocked(fetchImpl).mock.calls[0]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>).Accept).toBe("application/vnd.github.raw+json");
  });

  it("returns an empty string when there is no README", async () => {
    const fetchImpl = (async () => json({}, 404)) as unknown as typeof fetch;

    await expect(fetchReadme("marek-dev/salonbook", undefined, fetchImpl)).resolves.toBe("");
  });

  it("raises a rate-limit error without a reset time when GitHub sends none", async () => {
    const fetchImpl = (async () => json({}, 429)) as unknown as typeof fetch;

    const error = await fetchReadme("marek-dev/salonbook", undefined, fetchImpl).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(GitHubRateLimitError);
    expect((error as GitHubRateLimitError).resetAt).toBeNull();
  });
});
