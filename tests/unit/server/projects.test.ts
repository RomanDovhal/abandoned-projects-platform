import { describe, expect, it } from "vitest";
import {
  buildProjectWhere,
  nextFreeSlug,
  projectEmbeddingText,
  toProjectDetail,
  toProjectSummary,
  type ProjectWithOwner,
} from "@/server/projects";
import { projectListQuerySchema } from "@/server/validation";

const row: ProjectWithOwner = {
  id: "p1",
  slug: "salonbook",
  ownerId: "u1",
  repoUrl: "https://github.com/marek-dev/salonbook",
  repoFullName: "marek-dev/salonbook",
  title: "SalonBook",
  summary: "Kalendarz wizyt dla salonu.",
  tags: ["rezerwacje"],
  subcategories: ["rezerwacje-wizyt"],
  audiences: ["uroda"],
  source: "AUTHOR",
  githubOwnerLogin: null,
  githubOwnerAvatar: null,
  githubStars: null,
  githubLanguage: null,
  githubTopics: [],
  githubPushedAt: null,
  stack: ["Next.js"],
  readiness: "MVP",
  licence: "MIT",
  mode: "CO_DEVELOP",
  whatWorks: ["Kalendarz"],
  whatMissing: ["SMS"],
  linkedinText: "Udostępniam SalonBook #AbandonedProjects",
  published: true,
  createdAt: new Date("2026-12-05T10:00:00.000Z"),
  updatedAt: new Date("2026-12-05T11:00:00.000Z"),
  owner: { id: "u1", name: "Marek", githubLogin: "marek-dev", image: null },
  description: "",
  requirements: [],
  videoUrl: null,
  demoUrl: null,
  media: [],
};

describe("project serialization", () => {
  it("maps rows to the public summary without the LinkedIn text", () => {
    const summary = toProjectSummary(row);
    expect(summary.createdAt).toBe("2026-12-05T10:00:00.000Z");
    expect(summary.owner).toEqual({
      id: "u1",
      name: "Marek",
      githubLogin: "marek-dev",
      image: null,
    });
    expect("linkedinText" in summary).toBe(false);
  });

  it("adds linkedinText and updatedAt on the detail view", () => {
    const detail = toProjectDetail(row);
    expect(detail.linkedinText).toContain("#AbandonedProjects");
    expect(detail.updatedAt).toBe("2026-12-05T11:00:00.000Z");
  });
});

describe("catalogue filters", () => {
  it("always restricts to published projects", () => {
    expect(buildProjectWhere({})).toEqual({ published: true });
  });

  it("combines tag, mode, readiness and text search", () => {
    const where = buildProjectWhere({
      tag: "rezerwacje",
      mode: "USE",
      readiness: "READY",
      q: "Salon",
    });
    expect(where.tags).toEqual({ has: "rezerwacje" });
    expect(where.mode).toBe("USE");
    expect(where.readiness).toBe("READY");
    expect(where.OR).toHaveLength(4);
  });

  it("coerces query-string values and drops invalid filters instead of failing", () => {
    const parsed = projectListQuerySchema.parse({
      mode: "NOPE",
      readiness: "MVP",
      page: "3",
      limit: "500",
      q: "  ",
    });
    expect(parsed).toEqual({
      mode: undefined,
      readiness: "MVP",
      page: 3,
      limit: 12,
      q: undefined,
      tag: undefined,
    });
  });
});

describe("slugs and embeddings", () => {
  it("picks the first free slug suffix", () => {
    expect(nextFreeSlug("salonbook", new Set())).toBe("salonbook");
    expect(nextFreeSlug("salonbook", new Set(["salonbook", "salonbook-2"]))).toBe("salonbook-3");
    expect(nextFreeSlug("", new Set())).toBe("projekt");
  });

  it("embeds title, summary, taxonomy labels, tags, working features and stack", () => {
    expect(projectEmbeddingText(row)).toBe(
      [
        "SalonBook",
        "Kalendarz wizyt dla salonu.",
        "Rezerwacje i kalendarze: Rezerwacje wizyt i usług; Salony urody i fryzjerzy",
        "rezerwacje",
        "Kalendarz",
        "Next.js",
      ].join("\n"),
    );
  });
});

describe("taxonomy, licences and GitHub projects in the catalogue", () => {
  it("filters by category, subcategory, audience, licence and source", async () => {
    const where = buildProjectWhere({
      category: "zdrowie-sport",
      subcategory: "zwierzeta",
      audience: "ngo",
      licence: "swobodna",
      source: "GITHUB",
    });
    expect(where.source).toBe("GITHUB");
    const and = where.AND as unknown[];
    expect(and).toContainEqual({
      subcategories: { hasSome: ["pacjenci", "treningi-karnety", "zwierzeta", "opieka-seniorzy"] },
    });
    expect(and).toContainEqual({ subcategories: { has: "zwierzeta" } });
    expect(and).toContainEqual({ audiences: { has: "ngo" } });
    const licence = and.find((item) => "licence" in (item as object)) as {
      licence: { in: string[] };
    };
    expect(licence.licence.in).toContain("MIT");
    expect(licence.licence.in).not.toContain("GPL-3.0");
  });

  it("serialises harvested projects without an owner but with GitHub stats", () => {
    const summary = toProjectSummary({
      ...row,
      ownerId: null,
      owner: null,
      source: "GITHUB",
      githubOwnerLogin: "jan",
      githubStars: 40,
      githubLanguage: "PHP",
      githubPushedAt: new Date("2024-01-01T00:00:00Z"),
    });
    expect(summary.owner).toBeNull();
    expect(summary.source).toBe("GITHUB");
    // The fixture says CO_DEVELOP, but a harvested author never offered co-authoring.
    expect(row.mode).toBe("CO_DEVELOP");
    expect(summary.mode).toBe("USE");
    expect(summary.github).toEqual({
      ownerLogin: "jan",
      stars: 40,
      language: "PHP",
      topics: [],
      pushedAt: "2024-01-01T00:00:00.000Z",
    });
  });

  it("lets only the GitHub owner claim a harvested project", async () => {
    const { canClaimHarvested } = await import("@/server/projects");
    const harvested = {
      source: "GITHUB" as const,
      githubOwnerLogin: "Jan",
      repoFullName: "Jan/app",
    };
    expect(canClaimHarvested("jan", harvested)).toBe(true);
    expect(canClaimHarvested("ktos-inny", harvested)).toBe(false);
    expect(canClaimHarvested(null, harvested)).toBe(false);
    expect(canClaimHarvested("jan", { ...harvested, source: "AUTHOR" })).toBe(false);
  });

  it("counts each project once per category", async () => {
    const { countTaxonomy } = await import("@/server/projects");
    const counts = countTaxonomy([
      { subcategories: ["rezerwacje-wizyt", "grafik-pracy"] },
      { subcategories: ["rezerwacje-wizyt", "faktury"] },
    ]);
    expect(counts.categories.get("kalendarze")).toBe(2);
    expect(counts.categories.get("finanse")).toBe(1);
    expect(counts.subcategories.get("rezerwacje-wizyt")).toBe(2);
  });
});

describe("author showcase on the project detail", () => {
  it("exposes media, video embed, demo, description, requirements and the cover", () => {
    const detail = toProjectDetail({
      ...row,
      description: "Akapit pierwszy.\n\nAkapit drugi.",
      requirements: ["Hosting z Node.js"],
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      demoUrl: "https://demo.example.com/",
      media: [
        { id: "m2", alt: "Kalendarz", width: 1600, height: 900, position: 0 },
        { id: "m1", alt: "Kartoteka", width: 800, height: 600, position: 1 },
      ],
    });
    expect(detail.videoEmbedUrl).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(detail.media.map((item) => item.url)).toEqual(["/api/media/m2", "/api/media/m1"]);
    expect(detail.cover).toMatchObject({ kind: "upload", url: "/api/media/m2", alt: "Kalendarz" });
    expect(detail.requirements).toEqual(["Hosting z Node.js"]);
    expect(detail.published).toBe(true);
  });

  it("falls back to GitHub's repository preview as the cover", () => {
    expect(toProjectSummary(row).cover).toMatchObject({
      kind: "github",
      id: null,
      url: "https://opengraph.githubassets.com/abandoned-projects/marek-dev/salonbook",
    });
  });
});
