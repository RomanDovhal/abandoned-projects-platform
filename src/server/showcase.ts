/**
 * Project showcase helpers — pure and shared by the server and the browser:
 * video links, image validation, cover fallbacks and the card completeness checklist.
 */

export const MAX_MEDIA_PER_PROJECT = 6;
/** Server-side cap per image. The browser resizes to MEDIA_MAX_DIMENSION before uploading. */
export const MAX_MEDIA_BYTES = 2_500_000;
export const MEDIA_MAX_DIMENSION = 1600;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AcceptedImageType = (typeof ACCEPTED_IMAGE_TYPES)[number];

export interface VideoInfo {
  provider: "youtube" | "vimeo" | "loom";
  id: string;
  /** Normalised link stored in the database. */
  canonicalUrl: string;
  /** Privacy-friendly embed URL for the <iframe>. */
  embedUrl: string;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** Accepts YouTube, Vimeo and Loom links; anything else (incl. other hosts) returns null. */
export function parseVideoUrl(input: string | null | undefined): VideoInfo | null {
  const raw = input?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^(www\.|m\.)/, "");
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    let id: string | undefined;
    if (host === "youtu.be") id = segments[0];
    else if (segments[0] === "watch") id = url.searchParams.get("v") ?? undefined;
    else if (["embed", "shorts", "live", "v"].includes(segments[0] ?? "")) id = segments[1];
    if (!id || !YOUTUBE_ID.test(id)) return null;
    return {
      provider: "youtube",
      id,
      canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = [...segments].reverse().find((segment) => /^\d{5,12}$/.test(segment));
    if (!id) return null;
    return {
      provider: "vimeo",
      id,
      canonicalUrl: `https://vimeo.com/${id}`,
      embedUrl: `https://player.vimeo.com/video/${id}?dnt=1`,
    };
  }

  if (host === "loom.com") {
    const id = segments[0] === "share" || segments[0] === "embed" ? segments[1] : undefined;
    if (!id || !/^[a-f0-9]{16,40}$/i.test(id)) return null;
    return {
      provider: "loom",
      id,
      canonicalUrl: `https://www.loom.com/share/${id}`,
      embedUrl: `https://www.loom.com/embed/${id}`,
    };
  }

  return null;
}

/** Only absolute http(s) links (demo pages). Returns the normalised URL or null. */
export function normalizeHttpUrl(input: string | null | undefined): string | null {
  const raw = input?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export interface ImageInfo {
  mime: AcceptedImageType;
  width: number;
  height: number;
}

const u16be = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const u16le = (b: Uint8Array, i: number) => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
const u24le = (b: Uint8Array, i: number) => u16le(b, i) | ((b[i + 2] ?? 0) << 16);
const u32be = (b: Uint8Array, i: number) => u16be(b, i) * 65536 + u16be(b, i + 2);
const ascii = (b: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...b.subarray(start, start + length));

/**
 * Detects the real image type from the file's bytes (never trusts the extension or the
 * Content-Type) and reads its dimensions. PNG, JPEG and WebP only — SVG is rejected on purpose.
 */
export function detectImage(bytes: Uint8Array): ImageInfo | null {
  if (bytes.length < 32) return null;

  // PNG: signature + IHDR chunk.
  if (
    bytes[0] === 0x89 &&
    ascii(bytes, 1, 3) === "PNG" &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    ascii(bytes, 12, 4) === "IHDR"
  ) {
    return valid({ mime: "image/png", width: u32be(bytes, 16), height: u32be(bytes, 20) });
  }

  // JPEG: walk the markers until a start-of-frame segment.
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      const marker = bytes[offset + 1] ?? 0;
      if (marker === 0xff) {
        offset += 1;
        continue;
      }
      const length = u16be(bytes, offset + 2);
      const isSof =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) {
        return valid({
          mime: "image/jpeg",
          height: u16be(bytes, offset + 5),
          width: u16be(bytes, offset + 7),
        });
      }
      if (length < 2) return null;
      offset += 2 + length;
    }
    return null;
  }

  // WebP: RIFF container with VP8 / VP8L / VP8X chunk.
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    const chunk = ascii(bytes, 12, 4);
    if (chunk === "VP8X") {
      return valid({
        mime: "image/webp",
        width: u24le(bytes, 24) + 1,
        height: u24le(bytes, 27) + 1,
      });
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const b1 = bytes[21] ?? 0;
      const b2 = bytes[22] ?? 0;
      const b3 = bytes[23] ?? 0;
      const b4 = bytes[24] ?? 0;
      return valid({
        mime: "image/webp",
        width: 1 + (((b2 & 0x3f) << 8) | b1),
        height: 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6)),
      });
    }
    if (chunk === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return valid({
        mime: "image/webp",
        width: u16le(bytes, 26) & 0x3fff,
        height: u16le(bytes, 28) & 0x3fff,
      });
    }
  }

  return null;
}

function valid(info: ImageInfo): ImageInfo | null {
  const ok = (n: number) => Number.isInteger(n) && n > 0 && n <= 20_000;
  return ok(info.width) && ok(info.height) ? info : null;
}

export function mediaUrl(id: string): string {
  return `/api/media/${encodeURIComponent(id)}`;
}

/** GitHub's auto-generated social preview — the cover for projects without uploaded photos. */
export function githubPreviewImage(repoFullName: string): string {
  return `https://opengraph.githubassets.com/abandoned-projects/${repoFullName
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export interface CompletenessItem {
  key: "photos" | "description" | "requirements" | "video" | "demo" | "taxonomy" | "gap";
  done: boolean;
}

/** What makes a card convincing for a non-technical seeker — shown to the author as a checklist. */
export function cardCompleteness(project: {
  mediaCount: number;
  description: string;
  requirements: readonly string[];
  videoUrl: string | null;
  demoUrl: string | null;
  subcategories: readonly string[];
  whatWorks: readonly string[];
  whatMissing: readonly string[];
}): { items: CompletenessItem[]; percent: number } {
  const items: CompletenessItem[] = [
    { key: "photos", done: project.mediaCount > 0 },
    { key: "description", done: project.description.trim().length >= 120 },
    { key: "requirements", done: project.requirements.length > 0 },
    { key: "video", done: Boolean(project.videoUrl) },
    { key: "demo", done: Boolean(project.demoUrl) },
    { key: "taxonomy", done: project.subcategories.length > 0 },
    { key: "gap", done: project.whatWorks.length > 0 && project.whatMissing.length > 0 },
  ];
  const percent = Math.round((items.filter((item) => item.done).length / items.length) * 100);
  return { items, percent };
}
