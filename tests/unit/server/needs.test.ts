import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, embed } = vi.hoisted(() => ({
  db: {
    need: { findMany: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
    needResponse: { create: vi.fn() },
    project: { findFirst: vi.fn() },
    $executeRaw: vi.fn(),
  },
  embed: vi.fn(),
}));
vi.mock("@/server/db", () => ({
  db,
  toPgVectorLiteral: (values: number[]) => `[${values.join(",")}]`,
}));
vi.mock("@/server/ai", () => ({ getAiProvider: () => ({ embed }) }));

import { buildNeedWhere, createNeed, listOpenNeeds, respondToNeed } from "@/server/needs";

const author = { id: "u1", name: "Marek", githubLogin: "marek-dev", image: null };

const responseRow = {
  id: "nr1",
  message: "Mam gotowy kalendarz.",
  repoUrl: "https://github.com/marek-dev/salonbook",
  createdAt: new Date("2026-12-06T12:00:00.000Z"),
  author,
  project: { slug: "salonbook", title: "SalonBook", published: true },
};

const needRow = {
  id: "n1",
  title: "Zapisy klientów do salonu",
  description: "Potrzebuję prostego kalendarza wizyt dla salonu fryzjerskiego.",
  tags: ["rezerwacje"],
  subcategories: ["rezerwacje-wizyt"],
  audiences: ["uroda"],
  status: "OPEN",
  createdAt: new Date("2026-12-06T10:00:00.000Z"),
  responses: [responseRow],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("buildNeedWhere", () => {
  it("shows only open needs by default", () => {
    expect(buildNeedWhere({})).toEqual({ status: "OPEN" });
  });

  it("expands a category into its subcategories", () => {
    const where = buildNeedWhere({ category: "kalendarze", audience: "uroda", tag: "crm" });
    expect(where.tags).toEqual({ has: "crm" });
    expect(where.audiences).toEqual({ has: "uroda" });
    expect(where.subcategories).toEqual({ hasSome: expect.arrayContaining(["rezerwacje-wizyt"]) });
  });

  it("ignores an unknown category", () => {
    expect(buildNeedWhere({ category: "nie-istnieje" }).subcategories).toBeUndefined();
  });
});

describe("listOpenNeeds", () => {
  it("maps rows to the public board without contact emails", async () => {
    db.need.findMany.mockResolvedValue([needRow]);

    const [need] = await listOpenNeeds();

    expect(need).toMatchObject({
      id: "n1",
      responseCount: 1,
      createdAt: "2026-12-06T10:00:00.000Z",
    });
    expect(need?.responses[0]).toMatchObject({
      projectSlug: "salonbook",
      projectTitle: "SalonBook",
    });
    expect(JSON.stringify(need)).not.toContain("contactEmail");
  });

  it("hides links to projects that are not published", async () => {
    db.need.findMany.mockResolvedValue([
      {
        ...needRow,
        responses: [{ ...responseRow, project: { ...responseRow.project, published: false } }],
      },
    ]);

    const [need] = await listOpenNeeds();

    expect(need?.responses[0]).toMatchObject({ projectSlug: null, projectTitle: null });
  });
});

describe("createNeed", () => {
  const input = {
    title: "Zapisy klientów do salonu",
    description: "Potrzebuję prostego kalendarza wizyt dla salonu fryzjerskiego.",
    tags: ["Rezerwacje", "rezerwacje"],
    contactEmail: undefined,
  };

  it("deduplicates tags, stores the need and saves its embedding", async () => {
    db.need.create.mockResolvedValue({ ...needRow, responses: [] });
    embed.mockResolvedValue([0.1, 0.2]);

    const need = await createNeed(input);

    expect(db.need.create.mock.calls[0]?.[0].data.tags).toEqual(["rezerwacje"]);
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    expect(need.responseCount).toBe(0);
  });

  it("classifies the text when the seeker picks no categories", async () => {
    db.need.create.mockResolvedValue({ ...needRow, responses: [] });
    embed.mockResolvedValue([0.1]);

    await createNeed(input);

    const data = db.need.create.mock.calls[0]?.[0].data;
    expect(data.subcategories.length).toBeGreaterThan(0);
    expect(data.contactEmail).toBeNull();
  });

  it("still publishes the need when embedding fails", async () => {
    db.need.create.mockResolvedValue({ ...needRow, responses: [] });
    embed.mockRejectedValue(new Error("quota"));

    await expect(createNeed(input)).resolves.toMatchObject({ id: "n1" });
    expect(db.$executeRaw).not.toHaveBeenCalled();
  });
});

describe("respondToNeed", () => {
  it("returns 404 for a need that is not open", async () => {
    db.need.findFirst.mockResolvedValue(null);

    await expect(respondToNeed("u1", "n1", { message: "Mam rozwiązanie" })).resolves.toMatchObject({
      ok: false,
      status: 404,
    });
  });

  it("rejects a project that does not belong to the author", async () => {
    db.need.findFirst.mockResolvedValue({ id: "n1" });
    db.project.findFirst.mockResolvedValue(null);

    const result = await respondToNeed("u1", "n1", {
      message: "Zobacz mój projekt",
      projectId: "p9",
    });

    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(db.needResponse.create).not.toHaveBeenCalled();
  });

  it("uses the linked project's repository when no URL is given", async () => {
    db.need.findFirst.mockResolvedValue({ id: "n1" });
    db.project.findFirst.mockResolvedValue({ repoUrl: "https://github.com/marek-dev/salonbook" });
    db.needResponse.create.mockResolvedValue(responseRow);

    const result = await respondToNeed("u1", "n1", {
      message: "Zobacz mój projekt",
      projectId: "p1",
    });

    expect(result.ok).toBe(true);
    expect(db.needResponse.create.mock.calls[0]?.[0].data.repoUrl).toBe(
      "https://github.com/marek-dev/salonbook",
    );
  });
});
