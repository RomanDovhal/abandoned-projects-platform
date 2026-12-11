import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  project: { findFirst: vi.fn() },
  projectMedia: {
    count: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
    findUnique: vi.fn(),
  },
  $transaction: vi.fn(),
}));
vi.mock("@/server/db", () => ({ db }));

import {
  addProjectMedia,
  deleteProjectMedia,
  getMediaForViewer,
  reorderIds,
  updateProjectMedia,
} from "@/server/media";

/** A minimal PNG header (signature + IHDR) describing a 640×480 image. */
function pngBytes(width = 640, height = 480): Uint8Array {
  const bytes = new Uint8Array(64);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

const ownedProject = () => db.project.findFirst.mockResolvedValue({ id: "p1" });

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockResolvedValue([]);
});

describe("reorderIds", () => {
  const ids = ["a", "b", "c"];

  it("moves a photo to the cover position", () => {
    expect(reorderIds(ids, "c", "cover")).toEqual(["c", "a", "b"]);
  });

  it("moves a photo one step up or down within bounds", () => {
    expect(reorderIds(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(reorderIds(ids, "a", "up")).toEqual(["a", "b", "c"]);
    expect(reorderIds(ids, "c", "down")).toEqual(["a", "b", "c"]);
  });

  it("leaves the order unchanged for an unknown id", () => {
    expect(reorderIds(ids, "x", "cover")).toEqual(ids);
  });
});

describe("addProjectMedia", () => {
  it("returns 404 when the project is not the owner's", async () => {
    db.project.findFirst.mockResolvedValue(null);

    await expect(addProjectMedia("u1", "salonbook", pngBytes(), "Kalendarz")).resolves.toEqual({
      ok: false,
      status: 404,
      error: "Nie znaleziono projektu.",
    });
  });

  it("rejects files that are not supported images", async () => {
    ownedProject();

    const result = await addProjectMedia("u1", "salonbook", new Uint8Array(64), "Kalendarz");

    expect(result).toMatchObject({ ok: false, status: 400 });
    expect(db.projectMedia.create).not.toHaveBeenCalled();
  });

  it("rejects a seventh photo", async () => {
    ownedProject();
    db.projectMedia.count.mockResolvedValue(6);

    const result = await addProjectMedia("u1", "salonbook", pngBytes(), "Kalendarz");

    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it("stores a valid image after the existing ones", async () => {
    ownedProject();
    db.projectMedia.count.mockResolvedValue(2);
    db.projectMedia.create.mockResolvedValue({
      id: "m3",
      alt: "Kalendarz",
      width: 640,
      height: 480,
    });

    const result = await addProjectMedia("u1", "salonbook", pngBytes(), "Kalendarz");

    expect(result).toEqual({
      ok: true,
      value: { id: "m3", url: "/api/media/m3", alt: "Kalendarz", width: 640, height: 480 },
    });
    expect(db.projectMedia.create.mock.calls[0]?.[0].data).toMatchObject({
      projectId: "p1",
      position: 2,
      mimeType: "image/png",
    });
  });
});

describe("updateProjectMedia", () => {
  it("returns 404 for a photo that is not in the project", async () => {
    ownedProject();
    db.projectMedia.findMany.mockResolvedValue([{ id: "m1" }]);

    await expect(updateProjectMedia("u1", "salonbook", "m9", { alt: "x" })).resolves.toMatchObject({
      ok: false,
      status: 404,
    });
  });

  it("makes a photo the cover and returns the new order", async () => {
    ownedProject();
    db.projectMedia.findMany
      .mockResolvedValueOnce([{ id: "m1" }, { id: "m2" }])
      .mockResolvedValueOnce([
        { id: "m2", alt: "", width: 10, height: 10 },
        { id: "m1", alt: "", width: 10, height: 10 },
      ]);

    const result = await updateProjectMedia("u1", "salonbook", "m2", { makeCover: true });

    expect(result.ok && result.value.map((item) => item.id)).toEqual(["m2", "m1"]);
    expect(db.projectMedia.update).toHaveBeenCalledWith({
      where: { id: "m2" },
      data: { position: 0 },
    });
    expect(db.projectMedia.update).toHaveBeenCalledWith({
      where: { id: "m1" },
      data: { position: 1 },
    });
  });
});

describe("deleteProjectMedia", () => {
  it("returns 404 when nothing was deleted", async () => {
    ownedProject();
    db.projectMedia.deleteMany.mockResolvedValue({ count: 0 });

    await expect(deleteProjectMedia("u1", "salonbook", "m9")).resolves.toMatchObject({
      ok: false,
      status: 404,
    });
  });

  it("renumbers the remaining photos", async () => {
    ownedProject();
    db.projectMedia.deleteMany.mockResolvedValue({ count: 1 });
    db.projectMedia.findMany
      .mockResolvedValueOnce([{ id: "m2" }])
      .mockResolvedValueOnce([{ id: "m2", alt: "", width: 10, height: 10 }]);

    const result = await deleteProjectMedia("u1", "salonbook", "m1");

    expect(result.ok).toBe(true);
    expect(db.projectMedia.update).toHaveBeenCalledWith({
      where: { id: "m2" },
      data: { position: 0 },
    });
  });
});

describe("getMediaForViewer", () => {
  const media = (published: boolean) => ({
    bytes: new Uint8Array([1]),
    mimeType: "image/png",
    project: { published, ownerId: "u1" },
  });

  it("serves photos of published projects to everyone", async () => {
    db.projectMedia.findUnique.mockResolvedValue(media(true));

    await expect(getMediaForViewer("m1", null)).resolves.toMatchObject({ isPublic: true });
  });

  it("shows draft photos only to the owner", async () => {
    db.projectMedia.findUnique.mockResolvedValue(media(false));

    await expect(getMediaForViewer("m1", null)).resolves.toBeNull();
    await expect(getMediaForViewer("m1", "u2")).resolves.toBeNull();
    await expect(getMediaForViewer("m1", "u1")).resolves.toMatchObject({ isPublic: false });
  });
});
