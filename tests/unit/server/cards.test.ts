import { describe, expect, it } from "vitest";
import { MockAiProvider } from "@/server/ai";
import {
  aiCardSchema,
  buildCardPrompt,
  CARD_SYSTEM_INSTRUCTION,
  resolveLicence,
  resolveTaxonomy,
  toGeneratedCard,
  type RepoMaterial,
} from "@/server/cards";

const repo: RepoMaterial = {
  fullName: "marek-dev/salon-book",
  htmlUrl: "https://github.com/marek-dev/salon-book",
  description: "Booking calendar for beauty salons with customer records",
  language: "TypeScript",
  topics: ["booking", "salon"],
  licence: "Apache-2.0",
  ownerLogin: "marek-dev",
  ownerAvatar: null,
  stars: 12,
  pushedAt: "2025-01-10T00:00:00Z",
  readme: "# SalonBook\nKalendarz rezerwacji wizyt dla salonu kosmetycznego.",
  fileTree: ["package.json", "src/"],
  manifests: { "package.json": '{"dependencies":{"next":"16"}}' },
};

describe("project card generation", () => {
  it("starts the prompt with repoFullName and includes README, licence and manifests", () => {
    const prompt = buildCardPrompt(repo);
    expect(prompt.startsWith("repoFullName: marek-dev/salon-book")).toBe(true);
    expect(prompt).toContain("Kalendarz rezerwacji wizyt");
    expect(prompt).toContain("Licencja: Apache-2.0");
    expect(prompt).toContain("--- package.json ---");
  });

  it("gives the AI the fixed taxonomy to choose from", () => {
    expect(CARD_SYSTEM_INSTRUCTION).toContain("rezerwacje-wizyt — Rezerwacje wizyt i usług");
    expect(CARD_SYSTEM_INSTRUCTION).toContain("ngo — Fundacje, stowarzyszenia i NGO");
  });

  it("produces a classified card through the mock provider and keeps the repo licence", async () => {
    const raw = await new MockAiProvider(768).generateJson({
      prompt: buildCardPrompt(repo),
      schema: aiCardSchema,
      task: "generate_card",
    });
    const card = toGeneratedCard(repo, raw);
    expect(card.title).toContain("Salon Book");
    expect(card.subcategories).toContain("rezerwacje-wizyt");
    expect(card.audiences).toContain("uroda");
    expect(card.suggestedLicence).toBe("Apache-2.0");
    expect(card.repoLicence).toBe("Apache-2.0");
    expect(card.github).toEqual({
      ownerLogin: "marek-dev",
      stars: 12,
      language: "TypeScript",
      topics: ["booking", "salon"],
      pushedAt: "2025-01-10T00:00:00Z",
    });
  });

  it("lets the repo licence win and only accepts known licences from the AI", () => {
    expect(resolveLicence("MIT", "GPL-3.0")).toBe("MIT");
    expect(resolveLicence("bsd-3-clause", "MIT")).toBe("BSD-3-Clause");
    expect(resolveLicence("GPL-3.0-or-later", "MIT")).toBe("GPL-3.0");
    // A real repo licence is never replaced by the AI's guess, even if we cannot explain it.
    expect(resolveLicence("EUPL-1.1", "MIT")).toBe("EUPL-1.1");
    expect(resolveLicence(null, "apache-2.0")).toBe("Apache-2.0");
    expect(resolveLicence(null, "made-up")).toBe("MIT");
  });

  it("drops invented slugs and falls back to the keyword classifier", () => {
    expect(
      resolveTaxonomy({ subcategories: ["wymyslona", "faktury"], audiences: ["ngo", "x"] }, repo),
    ).toEqual({ subcategories: ["faktury"], audiences: ["ngo"] });
    const fallback = resolveTaxonomy({ subcategories: ["nope"], audiences: [] }, repo);
    expect(fallback.subcategories).toContain("rezerwacje-wizyt");
    expect(fallback.audiences).toContain("uroda");
  });
});
