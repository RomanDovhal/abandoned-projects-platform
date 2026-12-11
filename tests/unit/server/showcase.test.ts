import { describe, expect, it } from "vitest";
import { reorderIds } from "@/server/media";
import {
  cardCompleteness,
  detectImage,
  githubPreviewImage,
  normalizeHttpUrl,
  parseVideoUrl,
} from "@/server/showcase";
import { createProjectSchema, updateMediaSchema, updateProjectSchema } from "@/server/validation";

function bytes(length: number, fill: Record<number, number | string>): Uint8Array {
  const out = new Uint8Array(length);
  for (const [index, value] of Object.entries(fill)) {
    const start = Number(index);
    if (typeof value === "number") out[start] = value;
    else for (let i = 0; i < value.length; i += 1) out[start + i] = value.charCodeAt(i);
  }
  return out;
}

const png = (w: number, h: number) =>
  bytes(40, {
    0: 0x89,
    1: "PNG",
    4: 0x0d,
    5: 0x0a,
    6: 0x1a,
    7: 0x0a,
    12: "IHDR",
    16: (w >>> 24) & 255,
    17: (w >>> 16) & 255,
    18: (w >>> 8) & 255,
    19: w & 255,
    20: (h >>> 24) & 255,
    21: (h >>> 16) & 255,
    22: (h >>> 8) & 255,
    23: h & 255,
  });

// SOI, APP0 (length 16), SOF0 with height 600 / width 800.
const jpeg = bytes(64, {
  0: 0xff,
  1: 0xd8,
  2: 0xff,
  3: 0xe0,
  4: 0x00,
  5: 0x10,
  6: "JFIF",
  20: 0xff,
  21: 0xc0,
  22: 0x00,
  23: 0x11,
  24: 0x08,
  25: 0x02,
  26: 0x58,
  27: 0x03,
  28: 0x20,
});

// RIFF/WEBP with an extended (VP8X) header: canvas 1920×1080 (stored minus one, 24-bit LE).
const webp = bytes(40, {
  0: "RIFF",
  8: "WEBP",
  12: "VP8X",
  24: 0x7f,
  25: 0x07,
  26: 0x00,
  27: 0x37,
  28: 0x04,
  29: 0x00,
});

describe("video links", () => {
  it("normalises YouTube, Vimeo and Loom links to privacy-friendly embeds", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://youtube.com/shorts/dQw4w9WgXcQ",
      "https://m.youtube.com/embed/dQw4w9WgXcQ",
    ]) {
      expect(parseVideoUrl(url)).toMatchObject({
        provider: "youtube",
        canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      });
    }
    expect(parseVideoUrl("https://vimeo.com/channels/staff/123456789")?.embedUrl).toBe(
      "https://player.vimeo.com/video/123456789?dnt=1",
    );
    expect(parseVideoUrl("https://www.loom.com/share/0123456789abcdef0123")?.embedUrl).toBe(
      "https://www.loom.com/embed/0123456789abcdef0123",
    );
  });

  it("rejects other hosts, scripts and malformed ids", () => {
    expect(parseVideoUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoUrl("javascript:alert(1)")).toBeNull();
    expect(parseVideoUrl("https://youtube.com/watch?v=short")).toBeNull();
    expect(parseVideoUrl("")).toBeNull();
  });

  it("accepts only plain http(s) demo links", () => {
    expect(normalizeHttpUrl("https://demo.example.com")).toBe("https://demo.example.com/");
    expect(normalizeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeHttpUrl("https://user:pass@example.com")).toBeNull();
    expect(normalizeHttpUrl("example.com")).toBeNull();
  });
});

describe("image validation by content", () => {
  it("reads PNG, JPEG and WebP dimensions from the bytes", () => {
    expect(detectImage(png(1280, 720))).toEqual({ mime: "image/png", width: 1280, height: 720 });
    expect(detectImage(jpeg)).toEqual({ mime: "image/jpeg", width: 800, height: 600 });
    expect(detectImage(webp)).toEqual({ mime: "image/webp", width: 1920, height: 1080 });
  });

  it("rejects SVG, HTML, truncated and absurd images", () => {
    const text = (value: string) => new TextEncoder().encode(value.padEnd(64, " "));
    expect(detectImage(text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectImage(text("<html><script>alert(1)</script></html>"))).toBeNull();
    expect(detectImage(png(1280, 720).subarray(0, 20))).toBeNull();
    expect(detectImage(png(0, 720))).toBeNull();
    expect(detectImage(png(50_000, 720))).toBeNull();
  });
});

describe("media order", () => {
  it("moves an image to the cover position or one step", () => {
    expect(reorderIds(["a", "b", "c"], "c", "cover")).toEqual(["c", "a", "b"]);
    expect(reorderIds(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(reorderIds(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(reorderIds(["a", "b"], "a", "up")).toEqual(["a", "b"]);
    expect(reorderIds(["a", "b"], "x", "cover")).toEqual(["a", "b"]);
  });
});

describe("card completeness", () => {
  it("scores what a non-technical seeker needs to see", () => {
    const empty = cardCompleteness({
      mediaCount: 0,
      description: "",
      requirements: [],
      videoUrl: null,
      demoUrl: null,
      subcategories: ["faktury"],
      whatWorks: ["a"],
      whatMissing: ["b"],
    });
    expect(empty.percent).toBe(29);
    expect(empty.items.filter((item) => !item.done).map((item) => item.key)).toEqual([
      "photos",
      "description",
      "requirements",
      "video",
      "demo",
    ]);
    const full = cardCompleteness({
      mediaCount: 2,
      description: "x".repeat(150),
      requirements: ["Hosting"],
      videoUrl: "https://youtu.be/dQw4w9WgXcQ",
      demoUrl: "https://demo.example.com/",
      subcategories: ["faktury"],
      whatWorks: ["a"],
      whatMissing: ["b"],
    });
    expect(full.percent).toBe(100);
  });

  it("builds the GitHub preview URL", () => {
    expect(githubPreviewImage("jan/my app")).toBe(
      "https://opengraph.githubassets.com/abandoned-projects/jan/my%20app",
    );
  });
});

describe("showcase validation", () => {
  const base = {
    repoFullName: "marek-dev/salonbook",
    repoUrl: "https://github.com/marek-dev/salonbook",
    title: "SalonBook",
    summary: "Kalendarz rezerwacji wizyt dla małego salonu kosmetycznego.",
    subcategories: ["rezerwacje-wizyt"],
    stack: ["Next.js"],
    readiness: "MVP",
    licence: "MIT",
    mode: "CO_DEVELOP",
    whatWorks: ["Kalendarz"],
    whatMissing: ["SMS"],
    linkedinText: "Udostępniam SalonBook na Abandoned Projects #AbandonedProjects",
  };

  it("publishes immediately by default and can save a draft", () => {
    const parsed = createProjectSchema.parse(base);
    expect(parsed).toMatchObject({
      published: true,
      videoUrl: null,
      demoUrl: null,
      description: "",
    });
    expect(createProjectSchema.parse({ ...base, published: false }).published).toBe(false);
  });

  it("canonicalises video links and rejects unsupported ones with a Polish message", () => {
    expect(
      createProjectSchema.parse({ ...base, videoUrl: "https://youtu.be/dQw4w9WgXcQ" }).videoUrl,
    ).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    const bad = createProjectSchema.safeParse({ ...base, videoUrl: "https://evil.example/v" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0]?.message).toMatch(/YouTube, Vimeo albo Loom/);
    expect(createProjectSchema.safeParse({ ...base, demoUrl: "javascript:x" }).success).toBe(false);
  });

  it("PATCH keeps omitted fields untouched and allows clearing links", () => {
    expect(updateProjectSchema.parse({ title: "Nowy tytuł" })).toEqual({ title: "Nowy tytuł" });
    expect(updateProjectSchema.parse({ videoUrl: "", demoUrl: null })).toEqual({
      videoUrl: null,
      demoUrl: null,
    });
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
    expect(updateProjectSchema.safeParse({ subcategories: [] }).success).toBe(false);
  });

  it("validates media updates", () => {
    expect(updateMediaSchema.safeParse({ makeCover: true }).success).toBe(true);
    expect(updateMediaSchema.safeParse({ alt: "ok" }).success).toBe(false);
    expect(updateMediaSchema.safeParse({}).success).toBe(false);
  });
});
