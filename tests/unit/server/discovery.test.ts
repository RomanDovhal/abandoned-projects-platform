import { describe, expect, it, vi } from "vitest";
import { cosineSimilarity } from "@/server/ai";
import { MockAiProvider } from "@/server/ai/mock";
import {
  buildDiscoveryQuery,
  discoveryRejection,
  isGitHubDiscoveryEnabled,
  keywordsSchema,
  sanitizeKeywords,
} from "@/server/discovery";
import { fetchReadme, GitHubRateLimitError, type SearchedRepo } from "@/server/github/client";
import { HARVESTED_MODE } from "@/server/harvest";

const repo: SearchedRepo = {
  fullName: "jan/hive-keeper",
  name: "hive-keeper",
  htmlUrl: "https://github.com/jan/hive-keeper",
  description: "Beekeeping app to track hives, inspections and honey harvests",
  language: "TypeScript",
  topics: ["beekeeping"],
  licence: "MIT",
  ownerLogin: "jan",
  ownerAvatar: null,
  stars: 12,
  pushedAt: "2025-01-01T00:00:00Z",
  defaultBranch: "main",
  archived: false,
  fork: false,
};

describe("live GitHub discovery", () => {
  it("is on with real AI, off with the mock unless forced", () => {
    expect(isGitHubDiscoveryEnabled({ AI_PROVIDER: "gemini" })).toBe(true);
    expect(isGitHubDiscoveryEnabled({ AI_PROVIDER: "mock" })).toBe(false);
    expect(isGitHubDiscoveryEnabled({})).toBe(false);
    expect(isGitHubDiscoveryEnabled({ AI_PROVIDER: "mock", GITHUB_DISCOVERY: "true" })).toBe(true);
    expect(isGitHubDiscoveryEnabled({ AI_PROVIDER: "gemini", GITHUB_DISCOVERY: "false" })).toBe(
      false,
    );
  });

  it("keeps only plain keyword phrases, so AI output cannot inject search operators", () => {
    expect(
      sanitizeKeywords([
        "Beekeeping Hive Management",
        "beekeeping hive management",
        'stars:>1000 user:"x"',
        "a",
        "apiary",
      ]),
    ).toEqual(["beekeeping hive management", "stars 1000 user x"]);
    expect(buildDiscoveryQuery("beekeeping hive management")).toBe(
      "beekeeping hive management in:name,description,topics fork:false archived:false stars:>=2",
    );
  });

  it("offers only licensed, described, original repositories not yet in the catalogue", () => {
    const known = new Set(["ala/known"]);
    expect(discoveryRejection(repo, known)).toBeNull();
    expect(discoveryRejection({ ...repo, fullName: "ALA/known" }, known)).toBe(
      "already-in-catalogue",
    );
    expect(discoveryRejection({ ...repo, fork: true }, known)).toBe("fork-or-archived");
    expect(discoveryRejection({ ...repo, archived: true }, known)).toBe("fork-or-archived");
    expect(discoveryRejection({ ...repo, description: "app" }, known)).toBe("no-description");
    expect(discoveryRejection({ ...repo, licence: null }, known)).toBe("no-licence");
    expect(discoveryRejection({ ...repo, licence: "WTFPL-custom" }, known)).toBe("no-licence");
  });

  it("computes cosine similarity", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });

  it("the mock AI turns a Polish need into the taxonomy's English search phrases", async () => {
    const result = await new MockAiProvider(768).generateJson({
      prompt: "POTRZEBA: Nasze schronisko chce prowadzić listę zwierząt do adopcji",
      schema: keywordsSchema,
      task: "github_keywords",
    });
    expect(result.queries.length).toBeGreaterThan(0);
    expect(sanitizeKeywords(result.queries)).toEqual(result.queries);
  });

  it("harvested and discovered projects are always 'use under the licence'", () => {
    expect(HARVESTED_MODE).toBe("USE");
  });
});

describe("README through the GitHub REST API", () => {
  it("asks for the raw README with the token and returns its text", async () => {
    const fetchImpl = vi.fn(async () => new Response("# Hive keeper"));
    await expect(fetchReadme("jan/hive-keeper", "secret", fetchImpl)).resolves.toBe(
      "# Hive keeper",
    );
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.github.com/repos/jan/hive-keeper/readme");
    const headers = init.headers as Record<string, string>;
    expect(headers.Accept).toBe("application/vnd.github.raw+json");
    expect(headers.Authorization).toBe("Bearer secret");
  });

  it("returns an empty README when there is none and reports rate limits", async () => {
    await expect(
      fetchReadme("jan/x", undefined, async () => new Response("", { status: 404 })),
    ).resolves.toBe("");
    await expect(
      fetchReadme("jan/x", undefined, async () => new Response("", { status: 403 })),
    ).rejects.toBeInstanceOf(GitHubRateLimitError);
  });
});
