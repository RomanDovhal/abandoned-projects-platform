import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  project: { findMany: vi.fn() },
}));
vi.mock("@/server/db", () => ({
  db,
  toPgVectorLiteral: (values: number[]) => `[${values.join(",")}]`,
}));

import { MockAiProvider, type AiProvider } from "@/server/ai";
import {
  buildMatchFilterSql,
  buildMatchItems,
  interpretQuery,
  matchProjects,
  searchCatalogue,
} from "@/server/matching";
import { projectRow } from "../fixtures/project-row";

const query = "Potrzebuję kalendarza wizyt dla salonu fryzjerskiego";
const candidate = (id: string, score: number) => ({
  id,
  score,
  subcategories: ["rezerwacje-wizyt"],
  audiences: ["uroda"],
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_PROVIDER", "mock");
  vi.stubEnv("MATCH_MIN_SCORE", "0.5");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("matchProjects", () => {
  it("suggests a Needs Board post when nothing reaches the threshold", async () => {
    db.$queryRaw.mockResolvedValue([candidate("p1", 0.1)]);

    const result = await matchProjects(query);

    expect(result.matched).toBe(false);
    expect(result.suggestedNeed?.description).toBe(query);
    expect(db.project.findMany).not.toHaveBeenCalled();
  });

  it("returns ranked matches with a gap analysis for each project", async () => {
    db.$queryRaw.mockResolvedValue([candidate("p1", "0.83" as unknown as number)]);
    db.project.findMany.mockResolvedValue([projectRow]);

    const result = await matchProjects(query);

    expect(result.matched).toBe(true);
    expect(result.matches).toHaveLength(1);
    const [match] = result.matches;
    expect(match?.project.slug).toBe("salonbook");
    expect(match?.score).toBeGreaterThanOrEqual(0.83);
    expect(match?.coJuzMa.length).toBeGreaterThan(0);
  });
});

describe("searchCatalogue", () => {
  it("returns scored summaries without a gap analysis", async () => {
    db.$queryRaw.mockResolvedValue([candidate("p1", 0.9), candidate("gone", 0.8)]);
    db.project.findMany.mockResolvedValue([projectRow]);

    const hits = await searchCatalogue(query, {}, { limit: 3 });

    expect(hits).toEqual([{ project: expect.objectContaining({ id: "p1" }), score: 0.9 }]);
  });

  it("skips loading projects when nothing qualifies", async () => {
    db.$queryRaw.mockResolvedValue([]);

    await expect(searchCatalogue(query)).resolves.toEqual([]);
    expect(db.project.findMany).not.toHaveBeenCalled();
  });
});

describe("buildMatchItems", () => {
  it("drops candidates whose project no longer exists", async () => {
    db.project.findMany.mockResolvedValue([projectRow]);
    const ai = new MockAiProvider(768);

    const items = await buildMatchItems(
      ai,
      query,
      [
        { id: "p1", score: 0.9 },
        { id: "gone", score: 0.8 },
      ],
      [],
    );

    expect(items.map((item) => item.project.id)).toEqual(["p1"]);
    expect(items[0]?.matchedSubcategories).toEqual([]);
  });
});

describe("interpretQuery", () => {
  it("falls back to the keyword classifier when the AI fails", async () => {
    const failing = {
      name: "mock",
      generateJson: vi.fn().mockRejectedValue(new Error("quota")),
    } as unknown as AiProvider;

    const interpretation = await interpretQuery(failing, query);

    expect(interpretation.subcategories).toContain("rezerwacje-wizyt");
  });

  it("drops slugs the AI invented", async () => {
    const ai = {
      generateJson: vi
        .fn()
        .mockResolvedValue({ subcategories: ["rezerwacje-wizyt", "nie-istnieje"], audiences: [] }),
    } as unknown as AiProvider;

    await expect(interpretQuery(ai, query)).resolves.toEqual({
      subcategories: ["rezerwacje-wizyt"],
      audiences: [],
    });
  });
});

describe("buildMatchFilterSql", () => {
  it("adds one condition per valid filter and ignores unknown values", () => {
    expect(buildMatchFilterSql(undefined)).toHaveLength(0);
    expect(
      buildMatchFilterSql({ category: "kalendarze", audience: "uroda", licence: "komercyjnie" }),
    ).toHaveLength(3);
    expect(buildMatchFilterSql({ category: "nie-istnieje", audience: "nikt" })).toHaveLength(0);
  });
});
