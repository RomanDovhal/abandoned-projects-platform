import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, tx, embed } = vi.hoisted(() => {
  const tx = { project: { create: vi.fn(), update: vi.fn() }, $executeRaw: vi.fn() };
  return {
    tx,
    embed: vi.fn(),
    db: {
      user: { findUnique: vi.fn() },
      project: { findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() },
      $transaction: vi.fn(async (run: (client: typeof tx) => unknown) => run(tx)),
      $executeRaw: vi.fn(),
    },
  };
});
vi.mock("@/server/db", () => ({
  db,
  toPgVectorLiteral: (values: number[]) => `[${values.join(",")}]`,
}));
vi.mock("@/server/ai", () => ({ getAiProvider: () => ({ embed }) }));

import {
  canClaimHarvested,
  claimHarvestedProject,
  publishProject,
  updateProject,
  type PublishProjectInput,
} from "@/server/projects";
import { projectRow } from "../fixtures/project-row";

const input = {
  repoUrl: "https://github.com/marek-dev/salonbook",
  repoFullName: "marek-dev/salonbook",
  title: "SalonBook",
  summary: "Kalendarz wizyt dla salonu.",
  tags: ["rezerwacje"],
  subcategories: ["rezerwacje-wizyt"],
  audiences: ["uroda"],
  stack: ["Next.js"],
  readiness: "MVP",
  licence: "MIT",
  mode: "CO_DEVELOP",
  whatWorks: ["Kalendarz"],
  whatMissing: ["SMS"],
  linkedinText: "Udostępniam SalonBook",
  description: "",
  requirements: [],
  videoUrl: null,
  demoUrl: null,
  published: true,
} as unknown as PublishProjectInput;

beforeEach(() => {
  vi.clearAllMocks();
  embed.mockResolvedValue([0.1, 0.2]);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("canClaimHarvested", () => {
  const harvested = {
    source: "GITHUB" as const,
    githubOwnerLogin: "Marek-Dev",
    repoFullName: "marek-dev/salonbook",
  };

  it("lets the GitHub owner claim a harvested card, ignoring letter case", () => {
    expect(canClaimHarvested("marek-dev", harvested)).toBe(true);
  });

  it("falls back to the repository owner when the login is unknown", () => {
    expect(canClaimHarvested("marek-dev", { ...harvested, githubOwnerLogin: null })).toBe(true);
  });

  it("refuses other users, anonymous users and author projects", () => {
    expect(canClaimHarvested("someone-else", harvested)).toBe(false);
    expect(canClaimHarvested(null, harvested)).toBe(false);
    expect(canClaimHarvested("marek-dev", { ...harvested, source: "AUTHOR" })).toBe(false);
  });
});

describe("publishProject", () => {
  it("creates a new project with a free slug and stores its embedding", async () => {
    db.user.findUnique.mockResolvedValue({ githubLogin: "marek-dev" });
    db.project.findFirst.mockResolvedValue(null);
    db.project.findMany.mockResolvedValue([{ slug: "salonbook" }]);
    tx.project.create.mockResolvedValue(projectRow);

    const detail = await publishProject("u1", input);

    expect(tx.project.create.mock.calls[0]?.[0].data).toMatchObject({
      slug: "salonbook-2",
      ownerId: "u1",
      source: "AUTHOR",
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(detail.slug).toBe("salonbook");
  });

  it("claims the harvested card of the author's own repository instead of duplicating it", async () => {
    db.user.findUnique.mockResolvedValue({ githubLogin: "marek-dev" });
    db.project.findFirst.mockResolvedValue({
      id: "h1",
      source: "GITHUB",
      githubOwnerLogin: "marek-dev",
      repoFullName: "marek-dev/salonbook",
      published: true,
    });
    tx.project.update.mockResolvedValue(projectRow);

    await publishProject("u1", { ...input, published: false });

    expect(tx.project.create).not.toHaveBeenCalled();
    expect(tx.project.update.mock.calls[0]?.[0]).toMatchObject({
      where: { id: "h1" },
      data: { published: true },
    });
    expect(db.project.findMany).not.toHaveBeenCalled();
  });
});

describe("claimHarvestedProject", () => {
  it("returns 404 for an unknown harvested card", async () => {
    db.user.findUnique.mockResolvedValue({ githubLogin: "marek-dev" });
    db.project.findFirst.mockResolvedValue(null);

    await expect(claimHarvestedProject("u1", "salonbook")).resolves.toMatchObject({ status: 404 });
  });

  it("returns 403 when the author does not own the repository", async () => {
    db.user.findUnique.mockResolvedValue({ githubLogin: "someone-else" });
    db.project.findFirst.mockResolvedValue({
      id: "h1",
      slug: "salonbook",
      source: "GITHUB",
      githubOwnerLogin: "marek-dev",
      repoFullName: "marek-dev/salonbook",
    });

    await expect(claimHarvestedProject("u2", "salonbook")).resolves.toMatchObject({ status: 403 });
    expect(db.project.update).not.toHaveBeenCalled();
  });

  it("transfers the card to its GitHub owner and keeps the slug", async () => {
    db.user.findUnique.mockResolvedValue({ githubLogin: "marek-dev" });
    db.project.findFirst.mockResolvedValue({
      id: "h1",
      slug: "salonbook",
      source: "GITHUB",
      githubOwnerLogin: "marek-dev",
      repoFullName: "marek-dev/salonbook",
    });

    await expect(claimHarvestedProject("u1", "salonbook")).resolves.toEqual({
      ok: true,
      slug: "salonbook",
    });
    expect(db.project.update).toHaveBeenCalledWith({
      where: { id: "h1" },
      data: { ownerId: "u1", source: "AUTHOR" },
    });
  });
});

describe("updateProject", () => {
  it("returns null for a project the user does not own", async () => {
    db.project.findFirst.mockResolvedValue(null);

    await expect(updateProject("u2", "salonbook", { title: "Nowy" })).resolves.toBeNull();
    expect(db.project.update).not.toHaveBeenCalled();
  });

  it("re-embeds when a searchable field changes", async () => {
    db.project.findFirst.mockResolvedValue(projectRow);
    db.project.update.mockResolvedValue(projectRow);

    await updateProject("u1", "salonbook", { title: "SalonBook Pro" });

    expect(embed).toHaveBeenCalledTimes(1);
    expect(db.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it("skips re-embedding for presentation-only changes", async () => {
    db.project.findFirst.mockResolvedValue(projectRow);
    db.project.update.mockResolvedValue(projectRow);

    await updateProject("u1", "salonbook", { demoUrl: "https://demo.example.com" });

    expect(embed).not.toHaveBeenCalled();
  });

  it("keeps the edit when re-embedding fails", async () => {
    db.project.findFirst.mockResolvedValue(projectRow);
    db.project.update.mockResolvedValue(projectRow);
    embed.mockRejectedValue(new Error("quota"));

    await expect(updateProject("u1", "salonbook", { summary: "Nowy opis" })).resolves.toMatchObject(
      {
        slug: "salonbook",
      },
    );
  });
});
