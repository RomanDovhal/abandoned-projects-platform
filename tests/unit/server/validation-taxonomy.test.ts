import { describe, expect, it } from "vitest";
import {
  createNeedSchema,
  createProjectSchema,
  matchRequestSchema,
  projectListQuerySchema,
} from "@/server/validation";

const project = {
  repoFullName: "marek-dev/salonbook",
  repoUrl: "https://github.com/marek-dev/salonbook",
  title: "SalonBook",
  summary: "Kalendarz rezerwacji wizyt dla małego salonu kosmetycznego.",
  subcategories: ["rezerwacje-wizyt"],
  stack: ["Next.js"],
  readiness: "MVP",
  licence: "bsd-3",
  mode: "CO_DEVELOP",
  whatWorks: ["Kalendarz"],
  whatMissing: ["SMS"],
  linkedinText: "Udostępniam SalonBook na Abandoned Projects #AbandonedProjects",
};

describe("taxonomy validation", () => {
  it("requires 1–3 known subcategories and normalises the licence to SPDX", () => {
    const parsed = createProjectSchema.parse(project);
    expect(parsed.licence).toBe("BSD-3-Clause");
    expect(parsed.audiences).toEqual([]);
    expect(parsed.tags).toEqual([]);

    expect(createProjectSchema.safeParse({ ...project, subcategories: [] }).success).toBe(false);
    expect(
      createProjectSchema.safeParse({ ...project, subcategories: ["wymyslona"] }).success,
    ).toBe(false);
    expect(
      createProjectSchema.safeParse({
        ...project,
        subcategories: ["faktury", "zwierzeta", "wolontariat", "biblioteka"],
      }).success,
    ).toBe(false);
    expect(
      createProjectSchema.parse({ ...project, subcategories: ["faktury", "faktury"] })
        .subcategories,
    ).toEqual(["faktury"]);
    expect(createProjectSchema.safeParse({ ...project, audiences: ["kosmici"] }).success).toBe(
      false,
    );
  });

  it("drops invalid catalogue filters instead of failing", () => {
    expect(
      projectListQuerySchema.parse({
        category: "finanse",
        subcategory: "nie-ma",
        audience: "ngo",
        licence: "komercyjnie",
        source: "GITHUB",
      }),
    ).toMatchObject({
      category: "finanse",
      subcategory: undefined,
      audience: "ngo",
      licence: "komercyjnie",
      source: "GITHUB",
    });
  });

  it("accepts optional match filters and needs taxonomy", () => {
    expect(
      matchRequestSchema.parse({
        query: "Potrzebuję faktur dla fundacji",
        filters: { category: "finanse", licence: "zle" },
      }).filters,
    ).toEqual({ category: "finanse", audience: undefined, licence: undefined });
    expect(matchRequestSchema.parse({ query: "Potrzebuję faktur dla fundacji" }).filters).toEqual(
      {},
    );
    expect(
      createNeedSchema.safeParse({
        title: "Rezerwacja sali",
        description: "Potrzebujemy kalendarza rezerwacji sali w domu kultury.",
        subcategories: ["xyz"],
      }).success,
    ).toBe(false);
  });
});
