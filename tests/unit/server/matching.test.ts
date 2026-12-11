import { describe, expect, it } from "vitest";
import { MockAiProvider } from "@/server/ai";
import type { ProjectSummary } from "@/server/api-types";
import {
  buildGapPrompt,
  DEFAULT_MATCH_THRESHOLDS,
  fallbackGapAnalysis,
  gapAnalysisSchema,
  getMatchThreshold,
  selectMatches,
  suggestNeedDraft,
} from "@/server/matching";

const salonProject: ProjectSummary = {
  id: "p1",
  slug: "salonbook",
  title: "SalonBook — kalendarz rezerwacji",
  summary: "Kalendarz wizyt i kartoteka klientek dla małego salonu kosmetycznego.",
  tags: ["salon kosmetyczny", "rezerwacje"],
  stack: ["Next.js"],
  readiness: "MVP",
  licence: "MIT",
  mode: "CO_DEVELOP",
  repoUrl: "https://github.com/marek-dev/salonbook",
  repoFullName: "marek-dev/salonbook",
  whatWorks: ["Kalendarz rezerwacji wizyt", "Kartoteka klientek z historią zabiegów"],
  whatMissing: ["Przypomnienia SMS", "Płatności online"],
  owner: { id: "u1", name: "Marek", githubLogin: "marek-dev", image: null },
  createdAt: "2026-12-05T10:00:00.000Z",
  subcategories: ["rezerwacje-wizyt", "kartoteka-klientow"],
  audiences: ["uroda"],
  source: "AUTHOR",
  github: { ownerLogin: "marek-dev", stars: null, language: null, topics: [], pushedAt: null },
  cover: {
    kind: "github",
    id: null,
    url: "https://opengraph.githubassets.com/abandoned-projects/marek-dev/salonbook",
    alt: "Podgląd repozytorium",
    width: 1200,
    height: 600,
  },
};

describe("match threshold", () => {
  it("uses a per-provider default", () => {
    expect(getMatchThreshold("mock", {})).toBe(DEFAULT_MATCH_THRESHOLDS.mock);
    expect(getMatchThreshold("vertex", {})).toBe(DEFAULT_MATCH_THRESHOLDS.vertex);
  });

  it("accepts a valid MATCH_MIN_SCORE override and ignores invalid ones", () => {
    expect(getMatchThreshold("vertex", { MATCH_MIN_SCORE: "0.45" })).toBe(0.45);
    expect(getMatchThreshold("mock", { MATCH_MIN_SCORE: "abc" })).toBe(
      DEFAULT_MATCH_THRESHOLDS.mock,
    );
    expect(getMatchThreshold("mock", { MATCH_MIN_SCORE: "1.5" })).toBe(
      DEFAULT_MATCH_THRESHOLDS.mock,
    );
  });
});

describe("selectMatches", () => {
  it("drops candidates below the threshold, sorts best first and caps the list", () => {
    const selected = selectMatches(
      [
        { id: "a", score: 0.3 },
        { id: "b", score: 0.9 },
        { id: "c", score: 0.1 },
        { id: "d", score: 0.5 },
      ],
      0.25,
      2,
    );
    expect(selected.map((match) => match.id)).toEqual(["b", "d"]);
  });

  it("returns nothing when no candidate is close enough (honest no-match)", () => {
    expect(selectMatches([{ id: "a", score: 0.05 }], 0.2)).toEqual([]);
  });

  it("clamps scores into 0..1 and skips non-finite ones", () => {
    const selected = selectMatches(
      [
        { id: "a", score: 1.0000002 },
        { id: "b", score: Number.NaN },
      ],
      0.2,
    );
    expect(selected).toEqual([{ id: "a", score: 1 }]);
  });
});

describe("gap analysis", () => {
  it("embeds the user need and the project card in the prompt", () => {
    const prompt = buildGapPrompt("Potrzebuję kalendarza dla salonu", salonProject);
    expect(prompt).toContain("Potrzeba użytkownika: Potrzebuję kalendarza dla salonu");
    expect(prompt).toContain("CO_DZIALA: Kalendarz rezerwacji wizyt");
    expect(prompt).toContain("BRAKUJE: Płatności online");
  });

  it("mock provider echoes the project's own breakdown deterministically", async () => {
    const provider = new MockAiProvider(768);
    const gap = await provider.generateJson({
      prompt: buildGapPrompt("Potrzebuję kalendarza dla salonu", salonProject),
      schema: gapAnalysisSchema,
      task: "match_gap",
    });
    expect(gap.coJuzMa).toEqual(salonProject.whatWorks);
    expect(gap.czegoBrakuje).toEqual(salonProject.whatMissing);
    expect(gap.explanation).toContain("SalonBook");
  });

  it("falls back to the author's card when the AI call is unavailable", () => {
    const gap = fallbackGapAnalysis(salonProject);
    expect(gapAnalysisSchema.parse(gap)).toEqual(gap);
    expect(gap.coJuzMa).toEqual(salonProject.whatWorks);
  });
});

describe("suggestNeedDraft", () => {
  it("uses the first sentence as the title and the full query as the description", () => {
    const draft = suggestNeedDraft(
      "system do zarządzania pasieką z czujnikami temperatury w ulach. Mamy 40 uli.",
    );
    expect(draft.title).toBe("System do zarządzania pasieką z czujnikami temperatury w ulach");
    expect(draft.description).toContain("Mamy 40 uli.");
    expect(draft.tags).toEqual([]);
  });

  it("shortens very long titles on a word boundary", () => {
    const draft = suggestNeedDraft(`${"bardzo długi opis potrzeby ".repeat(10)}koniec`);
    expect(draft.title.length).toBeLessThanOrEqual(91);
    expect(draft.title.endsWith("…")).toBe(true);
  });
});

describe("hybrid ranking with the taxonomy", () => {
  it("boosts candidates sharing subcategories / audiences with the interpreted query", async () => {
    const { rankCandidates, SUBCATEGORY_BOOST, AUDIENCE_BOOST } = await import("@/server/matching");
    const ranked = rankCandidates(
      [
        { id: "a", score: 0.5, subcategories: ["rezerwacje-wizyt"], audiences: ["uroda"] },
        { id: "b", score: 0.52, subcategories: ["faktury"], audiences: [] },
      ],
      { subcategories: ["rezerwacje-wizyt"], audiences: ["uroda"] },
    );
    expect(ranked[0]).toEqual({
      id: "a",
      score: 0.5 + SUBCATEGORY_BOOST + AUDIENCE_BOOST,
      semanticScore: 0.5,
      matchedSubcategories: ["rezerwacje-wizyt"],
      matchedAudiences: ["uroda"],
    });
    expect(ranked[1]?.score).toBe(0.52);
    expect(selectMatches(ranked, 0.2).map((candidate) => candidate.id)).toEqual(["a", "b"]);
  });

  it("never lets the taxonomy bonus push a semantically unrelated project over the threshold", async () => {
    const { rankCandidates } = await import("@/server/matching");
    // Real case: "pasieka z czujnikami" was interpreted as inventory, boosting an
    // electronics-parts inventory from 0.70 to 0.78 with a 0.78 threshold.
    const ranked = rankCandidates(
      [{ id: "parts", score: 0.7, subcategories: ["inwentarz"], audiences: [] }],
      { subcategories: ["inwentarz"], audiences: [] },
    );
    expect(ranked[0]?.score).toBeCloseTo(0.78);
    expect(selectMatches(ranked, 0.78)).toEqual([]);
  });

  it("interprets queries with the mock AI and drops invented slugs", async () => {
    const { interpretQuery, sanitizeInterpretation } = await import("@/server/matching");
    const result = await interpretQuery(
      new MockAiProvider(768),
      "Schronisko dla psów szuka aplikacji do adopcji",
    );
    expect(result.subcategories[0]).toBe("zwierzeta");
    expect(result.audiences).toContain("ngo");
    expect(sanitizeInterpretation({ subcategories: ["zmyslone"], audiences: ["ngo"] })).toEqual({
      subcategories: [],
      audiences: ["ngo"],
    });
  });

  it("builds SQL filters for category, audience and licence", async () => {
    const { buildMatchFilterSql } = await import("@/server/matching");
    expect(buildMatchFilterSql({})).toHaveLength(0);
    const sql = buildMatchFilterSql({
      category: "finanse",
      audience: "ngo",
      licence: "komercyjnie",
    });
    expect(sql).toHaveLength(3);
    expect(sql[0]?.values[0]).toEqual([
      "faktury",
      "budzet-rozliczenia",
      "skladki",
      "dokumenty-archiwum",
    ]);
    expect(sql[1]?.values).toEqual(["ngo"]);
    expect(buildMatchFilterSql({ audience: "nie-ma" })).toHaveLength(0);
  });
});
