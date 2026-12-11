import type { ProjectMediaItem } from "./api-types";
import { db } from "./db";
import { detectImage, MAX_MEDIA_BYTES, MAX_MEDIA_PER_PROJECT, mediaUrl } from "./showcase";

export type MediaResult<T> =
  { ok: true; value: T } | { ok: false; status: 400 | 404; error: string };

const NOT_FOUND = { ok: false, status: 404, error: "Nie znaleziono projektu." } as const;

async function ownedProjectId(ownerId: string, slug: string): Promise<string | null> {
  const project = await db.project.findFirst({ where: { slug, ownerId }, select: { id: true } });
  return project?.id ?? null;
}

function toItem(row: { id: string; alt: string; width: number; height: number }): ProjectMediaItem {
  return { id: row.id, url: mediaUrl(row.id), alt: row.alt, width: row.width, height: row.height };
}

/** Validates and stores one image for the owner's project (appended after existing ones). */
export async function addProjectMedia(
  ownerId: string,
  slug: string,
  bytes: Uint8Array,
  alt: string,
): Promise<MediaResult<ProjectMediaItem>> {
  const projectId = await ownedProjectId(ownerId, slug);
  if (!projectId) return NOT_FOUND;

  if (bytes.byteLength > MAX_MEDIA_BYTES) {
    return { ok: false, status: 400, error: "Zdjęcie jest za duże (maks. 2,5 MB)." };
  }
  const info = detectImage(bytes);
  if (!info) {
    return { ok: false, status: 400, error: "Dodaj zdjęcie w formacie JPG, PNG lub WebP." };
  }

  const count = await db.projectMedia.count({ where: { projectId } });
  if (count >= MAX_MEDIA_PER_PROJECT) {
    return {
      ok: false,
      status: 400,
      error: `Projekt może mieć maksymalnie ${MAX_MEDIA_PER_PROJECT} zdjęć.`,
    };
  }

  const created = await db.projectMedia.create({
    data: {
      projectId,
      position: count,
      mimeType: info.mime,
      width: info.width,
      height: info.height,
      size: bytes.byteLength,
      alt,
      bytes: Buffer.from(bytes),
    },
    select: { id: true, alt: true, width: true, height: true },
  });
  return { ok: true, value: toItem(created) };
}

/** Moves `id` to the front (cover) or one step up/down; returns the new order of ids. */
export function reorderIds(ids: readonly string[], id: string, action: "cover" | "up" | "down") {
  const index = ids.indexOf(id);
  if (index === -1) return [...ids];
  const next = [...ids];
  next.splice(index, 1);
  const target =
    action === "cover"
      ? 0
      : action === "up"
        ? Math.max(0, index - 1)
        : Math.min(ids.length - 1, index + 1);
  next.splice(target, 0, id);
  return next;
}

export async function updateProjectMedia(
  ownerId: string,
  slug: string,
  mediaId: string,
  input: { alt?: string; makeCover?: true; move?: "up" | "down" },
): Promise<MediaResult<ProjectMediaItem[]>> {
  const projectId = await ownedProjectId(ownerId, slug);
  if (!projectId) return NOT_FOUND;
  const rows = await db.projectMedia.findMany({
    where: { projectId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  if (!rows.some((row) => row.id === mediaId)) {
    return { ok: false, status: 404, error: "Nie znaleziono zdjęcia." };
  }

  const action = input.makeCover ? "cover" : input.move;
  const order = action
    ? reorderIds(
        rows.map((row) => row.id),
        mediaId,
        action,
      )
    : null;

  await db.$transaction([
    ...(input.alt !== undefined
      ? [db.projectMedia.update({ where: { id: mediaId }, data: { alt: input.alt } })]
      : []),
    ...(order ?? []).map((id, position) =>
      db.projectMedia.update({ where: { id }, data: { position } }),
    ),
  ]);

  return { ok: true, value: await listProjectMedia(projectId) };
}

export async function deleteProjectMedia(
  ownerId: string,
  slug: string,
  mediaId: string,
): Promise<MediaResult<ProjectMediaItem[]>> {
  const projectId = await ownedProjectId(ownerId, slug);
  if (!projectId) return NOT_FOUND;
  const deleted = await db.projectMedia.deleteMany({ where: { id: mediaId, projectId } });
  if (deleted.count === 0) return { ok: false, status: 404, error: "Nie znaleziono zdjęcia." };

  // Re-number so the next photo becomes the cover.
  const remaining = await db.projectMedia.findMany({
    where: { projectId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  await db.$transaction(
    remaining.map((row, position) =>
      db.projectMedia.update({ where: { id: row.id }, data: { position } }),
    ),
  );
  return { ok: true, value: await listProjectMedia(projectId) };
}

async function listProjectMedia(projectId: string): Promise<ProjectMediaItem[]> {
  const rows = await db.projectMedia.findMany({
    where: { projectId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: { id: true, alt: true, width: true, height: true },
  });
  return rows.map(toItem);
}

/**
 * Image bytes for `GET /api/media/:id`. Photos of drafts are visible only to the project owner.
 */
export async function getMediaForViewer(
  id: string,
  viewerId: string | null,
): Promise<{ bytes: Uint8Array; mimeType: string; isPublic: boolean } | null> {
  const media = await db.projectMedia.findUnique({
    where: { id },
    select: {
      bytes: true,
      mimeType: true,
      project: { select: { published: true, ownerId: true } },
    },
  });
  if (!media) return null;
  const isPublic = media.project.published;
  if (!isPublic && (!viewerId || media.project.ownerId !== viewerId)) return null;
  return { bytes: media.bytes, mimeType: media.mimeType, isPublic };
}
