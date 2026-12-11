import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchedRepo } from "@/server/github/client";

const { db, tx, github } = vi.hoisted(() => {
  const tx = { project: { create: vi.fn() }, $executeRaw: vi.fn() };
  return {
    tx,
    db: {
      project: { findMany: vi.fn() },
      $transaction: vi.fn(async (run: (client: typeof tx) => unknown) => run(tx)),
    },
    github: { searchRepositories: vi.fn(), fetchReadme: vi.fn() },
  };
});
vi.mock("@/server/db", () => ({
  db,
  toPgVectorLiteral: (values: number[]) => `[${values.join(",")}]`,
}));
vi.mock("@/server/github/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/github/client")>()),
  searchRepositories: github.searchRepositories,
  fetchReadme: github.fetchReadme,
}));

import { GitHubRateLimitError } from "@/server/github/client";
import { HARVEST_MAX_PROJECTS, harvestGitHub, storeHarvested } from "@/server/harvest";

const repo = (fullName: string, overrides: Partial<SearchedRepo> = {}): SearchedRepo => ({
  fullName,
  name: fullName.split("/")[1] ?? fullName,
  htmlUrl: `https://github.com/${fullName}`,
  description: "Simple appointment booking for small salons",
  language: "PHP",
  topics: [],
  licence: "MIT",
  ownerLogin: fullName.split("/")[0] ?? "",
  ownerAvatar: null,
  stars: 14,
  pushedAt: "2024-02-01T00:00:00Z",
  defaultBranch: "main",
  archived: false,
  fork: false,
  ...overrides,
});

const now = new Date("2026-12-01T00:00:00Z");
const quiet = { now, aiDelayMs: 0, subcategories: ["rezerwacje-wizyt"] };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_PROVIDER", "mock");
  db.project.findMany.mockResolvedValue([]);
});

describe("harvestGitHub", () => {
  it("does nothing when the harvested catalogue is already full", async () => {
    db.project.findMany.mockResolvedValue(
      Array.from({ length: HARVEST_MAX_PROJECTS }, (_, i) => ({
        repoFullName: `dev/repo-${i}`,
        source: "GITHUB",
      })),
    );

    const report = await harvestGitHub(quiet);

    expect(report).toEqual({ added: [], skipped: [], searches: 0 });
    expect(github.searchRepositories).not.toHaveBeenCalled();
  });

  it("in a dry run lists usable repositories and explains every skip", async () => {
    db.project.findMany.mockResolvedValue([{ repoFullName: "Jan/Known", source: "AUTHOR" }]);
    github.searchRepositories.mockResolvedValue([
      repo("jan/booking-app"),
      repo("jan/known"),
      repo("jan/no-licence", { licence: null }),
      repo("jan/fork", { fork: true }),
    ]);

    const report = await harvestGitHub({ ...quiet, dryRun: true, perSubcategory: 5 });

    expect(report.searches).toBe(1);
    expect(report.added.map((item) => item.repoFullName)).toEqual(["jan/booking-app"]);
    expect(report.skipped.map((item) => item.repoFullName)).toEqual([
      "jan/known",
      "jan/no-licence",
      "jan/fork",
    ]);
    expect(tx.project.create).not.toHaveBeenCalled();
  });

  it("keeps going when one search fails", async () => {
    github.searchRepositories.mockRejectedValue(new Error("boom"));
    const log = vi.fn();

    const report = await harvestGitHub({ ...quiet, log });

    expect(report.added).toEqual([]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("boom"));
  });

  it("records a repository whose README cannot be read as skipped", async () => {
    github.searchRepositories.mockResolvedValue([repo("jan/booking-app")]);
    github.fetchReadme.mockRejectedValue(new GitHubRateLimitError(null));

    const report = await harvestGitHub(quiet);

    expect(report.added).toEqual([]);
    expect(report.skipped).toEqual([
      { repoFullName: "jan/booking-app", reason: "GitHub API rate limit exceeded." },
    ]);
  });
});

describe("storeHarvested", () => {
  it("stores the card as a published USE-only project with a free slug", async () => {
    db.project.findMany.mockResolvedValue([{ slug: "salonbook" }]);
    tx.project.create.mockResolvedValue({ id: "h1" });

    const card = {
      title: "SalonBook",
      summary: "Kalendarz wizyt.",
      tags: [],
      subcategories: ["rezerwacje-wizyt"],
      audiences: [],
      stack: [],
      readiness: "MVP",
      suggestedLicence: "MIT",
      suggestedMode: "CO_DEVELOP",
      whatWorks: ["Kalendarz"],
      whatMissing: [],
      linkedinText: "",
    } as unknown as Parameters<typeof storeHarvested>[1];

    const stored = await storeHarvested(repo("jan/booking-app"), card, [0.1, 0.2]);

    expect(stored).toEqual({ id: "h1", slug: "salonbook-2" });
    expect(tx.project.create.mock.calls[0]?.[0].data).toMatchObject({
      ownerId: null,
      source: "GITHUB",
      mode: "USE",
      published: true,
      githubOwnerLogin: "jan",
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });
});
