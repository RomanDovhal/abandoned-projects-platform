import { describe, expect, it } from "vitest";
import {
  AUDIENCE_SLUGS,
  AUDIENCES,
  CATEGORIES,
  classifyText,
  getCategoryOfSubcategory,
  sanitizeSlugs,
  isSubcategorySlug,
  SUBCATEGORY_SLUGS,
  taxonomyPromptSection,
} from "@/server/taxonomy";

describe("fixed taxonomy", () => {
  it("has unique, URL-safe slugs for categories, subcategories and audiences", () => {
    const all = [...CATEGORIES.map((c) => c.slug), ...SUBCATEGORY_SLUGS, ...AUDIENCE_SLUGS];
    expect(new Set(SUBCATEGORY_SLUGS).size).toBe(SUBCATEGORY_SLUGS.length);
    expect(new Set(AUDIENCE_SLUGS).size).toBe(AUDIENCE_SLUGS.length);
    for (const slug of all) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("gives every subcategory keywords and a GitHub search phrase", () => {
    for (const category of CATEGORIES) {
      expect(category.subcategories.length).toBeGreaterThan(0);
      for (const sub of category.subcategories) {
        expect(sub.keywords.length).toBeGreaterThan(0);
        expect(sub.github).toMatch(/^[a-z ]+$/);
        expect(getCategoryOfSubcategory(sub.slug)?.slug).toBe(category.slug);
      }
    }
    for (const audience of AUDIENCES) expect(audience.keywords.length).toBeGreaterThan(0);
  });

  it("lists every slug in the AI prompt section", () => {
    const section = taxonomyPromptSection();
    for (const slug of [...SUBCATEGORY_SLUGS, ...AUDIENCE_SLUGS]) expect(section).toContain(slug);
  });

  it("keeps only known slugs, de-duplicated and capped", () => {
    expect(
      sanitizeSlugs(["faktury", "x", "faktury", "zwierzeta", "wolontariat"], isSubcategorySlug, 2),
    ).toEqual(["faktury", "zwierzeta"]);
  });
});

describe("keyword classifier (mock AI + fallback)", () => {
  it("classifies Polish needs with inflected words", () => {
    const salon = classifyText(
      "Prowadzę mały salon kosmetyczny, potrzebuję kalendarza rezerwacji wizyt i kartoteki klientek.",
    );
    expect(salon.subcategories.slice(0, 2)).toEqual(
      expect.arrayContaining(["rezerwacje-wizyt", "kartoteka-klientow"]),
    );
    expect(salon.audiences).toContain("uroda");

    const shelter = classifyText("Nasze schronisko chce prowadzić listę psów do adopcji.");
    expect(shelter.subcategories[0]).toBe("zwierzeta");
    expect(shelter.audiences).toContain("ngo");
  });

  it("classifies English README text", () => {
    const result = classifyText("Simple invoice generator and expense tracker for freelancers");
    expect(result.subcategories).toEqual(expect.arrayContaining(["faktury", "budzet-rozliczenia"]));
    expect(result.audiences).toContain("mikrofirmy");
  });

  it("respects whole-word keywords (kot ≠ Kotlin)", () => {
    expect(classifyText("Aplikacja napisana w Kotlin").subcategories).not.toContain("zwierzeta");
    expect(classifyText("Adopcja: mamy kot i psy").subcategories).toContain("zwierzeta");
  });

  it("returns nothing for text outside the taxonomy", () => {
    expect(classifyText("system do zarządzania pasieką z czujnikami temperatury")).toEqual({
      subcategories: [],
      audiences: [],
    });
  });
});
