import { describe, expect, it } from "vitest";
import type { SearchedRepo } from "@/server/github/client";
import {
  buildHarvestQuery,
  harvestRejection,
  HARVEST_MAX_PROJECTS,
  interleavedSubcategories,
  pushedBeforeDate,
} from "@/server/harvest";
import { CATEGORIES, getSubcategory } from "@/server/taxonomy";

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

describe("GitHub harvest", () => {
  it("caps the catalogue at 60 harvested projects", () => {
    expect(HARVEST_MAX_PROJECTS).toBe(60);
  });

  it("builds an 'abandoned but usable' search query", () => {
    const sub = getSubcategory("rezerwacje-wizyt");
    expect(sub).toBeDefined();
    expect(buildHarvestQuery(sub!, "2026-06-05", 3)).toBe(
      "appointment booking in:name,description,topics fork:false stars:>=3 pushed:<2026-06-05",
    );
    expect(pushedBeforeDate(new Date("2026-12-05T12:00:00Z"), 6)).toBe("2026-06-05");
  });

  it("interleaves subcategories so a short run covers every category", () => {
    const order = interleavedSubcategories();
    expect(order.slice(0, CATEGORIES.length).map((sub) => sub.slug)).toEqual(
      CATEGORIES.map((category) => category.subcategories[0]?.slug),
    );
    expect(order).toHaveLength(CATEGORIES.flatMap((c) => c.subcategories).length);
    expect(interleavedSubcategories(["faktury"]).map((sub) => sub.slug)).toEqual(["faktury"]);
  });

  it("only accepts licensed, described, inactive, non-fork repos not yet in the catalogue", () => {
    const before = "2026-06-05";
    expect(harvestRejection(repo, new Set(), before)).toBeNull();
    expect(harvestRejection(repo, new Set(["jan/booking-app"]), before)).toMatch(/katalogu/);
    expect(harvestRejection({ ...repo, licence: null }, new Set(), before)).toMatch(/licencji/);
    expect(harvestRejection({ ...repo, licence: "WEIRD-1.0" }, new Set(), before)).toMatch(
      /nieobsługiwana/,
    );
    expect(harvestRejection({ ...repo, fork: true }, new Set(), before)).toBe("fork");
    expect(harvestRejection({ ...repo, description: "app" }, new Set(), before)).toMatch(/opisu/);
    expect(
      harvestRejection({ ...repo, pushedAt: "2026-11-01T00:00:00Z" }, new Set(), before),
    ).toMatch(/aktywnie/);
  });
});
