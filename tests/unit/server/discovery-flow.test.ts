import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchedRepo } from "@/server/github/client";

const { db, github, harvest } = vi.hoisted(() => ({
  db: { project: { findMany: vi.fn() } },
  github: { searchRepositories: vi.fn(), fetchReadme: vi.fn() },
  harvest: { prepareHarvested: vi.fn(), storeHarvested: vi.fn() },
}));
vi.mock("@/server/db", () => ({ db, toPgVectorLiteral: () => "[]" }));
vi.mock("@/server/github/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/github/client")>()),
  ...github,
}));
vi.mock("@/server/harvest", () => harvest);

import { getAiProvider } from "@/server/ai";
import { discoverOnGitHub } from "@/server/discovery";
import { GitHubRateLimitError } from "@/server/github/client";
import { projectRow } from "../fixtures/project-row";

const query = "Potrzebuję kalendarza wizyt dla salonu fryzjerskiego";

const repo: SearchedRepo = {
  fullName: "jan/booking-app",
  name: "booking-app",
  htmlUrl: "https://github.com/jan/booking-app",
  description: "Simple appointment booking for small salons",
  language: "PHP",
  topics: [],
  licence: "MIT",
  ownerLogin: "jan",
  ownerAvatar: null,
  stars: 14,
  pushedAt: "2024-02-01T00:00:00Z",
  defaultBranch: "main",
  archived: false,
  fork: false,
};

const card = { subcategories: ["rezerwacje-wizyt"], audiences: ["uroda"] };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_PROVIDER", "mock");
  vi.stubEnv("GITHUB_DISCOVERY", "true");
  vi.stubEnv("MATCH_MIN_SCORE", "0.5");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  db.project.findMany.mockResolvedValue([]);
  github.fetchReadme.mockResolvedValue("# Booking app");
});

describe("discoverOnGitHub", () => {
  it("does not touch GitHub when discovery is switched off", async () => {
    vi.stubEnv("GITHUB_DISCOVERY", "false");

    const result = await discoverOnGitHub(query);

    expect(result).toMatchObject({ searchedGitHub: false, matched: false, discovered: 0 });
    expect(github.searchRepositories).not.toHaveBeenCalled();
  });

  it("reports a searched but empty result when GitHub rate-limits the search", async () => {
    github.searchRepositories.mockRejectedValue(new GitHubRateLimitError(null));

    await expect(discoverOnGitHub(query)).resolves.toMatchObject({
      searchedGitHub: true,
      matched: false,
    });
  });

  it("drops repositories that do not fit the need", async () => {
    const queryVector = await getAiProvider().embed(query, "RETRIEVAL_QUERY");
    github.searchRepositories.mockResolvedValue([repo]);
    harvest.prepareHarvested.mockResolvedValue({ card, embedding: queryVector.map((v) => -v) });

    const result = await discoverOnGitHub(query);

    expect(result.matched).toBe(false);
    expect(harvest.storeHarvested).not.toHaveBeenCalled();
  });

  it("stores a fitting repository and returns it as a match", async () => {
    const queryVector = await getAiProvider().embed(query, "RETRIEVAL_QUERY");
    github.searchRepositories.mockResolvedValue([repo, { ...repo, fork: true }]);
    harvest.prepareHarvested.mockResolvedValue({ card, embedding: queryVector });
    harvest.storeHarvested.mockResolvedValue({ id: "p1", slug: "salonbook" });
    db.project.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([projectRow]);

    const result = await discoverOnGitHub(query);

    expect(harvest.storeHarvested).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ searchedGitHub: true, matched: true, discovered: 1 });
    expect(result.matches[0]?.matchedSubcategories).toEqual(["rezerwacje-wizyt"]);
  });

  it("skips a repository whose card cannot be generated", async () => {
    github.searchRepositories.mockResolvedValue([repo]);
    harvest.prepareHarvested.mockRejectedValue(new Error("AI down"));

    await expect(discoverOnGitHub(query)).resolves.toMatchObject({ matched: false });
  });
});
