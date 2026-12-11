"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/components/ui/utils";
import { pl } from "@/features/i18n/pl";
import { CoverImage } from "./CoverImage";
import type { ProjectCover, ProjectMediaItem } from "@/server/api-types";

/** Large current image with keyboard-accessible thumbnails; falls back to the cover. */
export function ProjectGallery({
  media,
  cover,
  label,
}: {
  media: ProjectMediaItem[];
  cover: ProjectCover;
  label: string;
}) {
  const [index, setIndex] = React.useState(0);
  const images = media.length > 0 ? media : [cover];
  const current = images[Math.min(index, images.length - 1)] ?? cover;

  return (
    <figure className="space-y-3" aria-label={pl.showcase.gallery}>
      <div className="overflow-hidden rounded-lg border border-border bg-secondary">
        <CoverImage
          key={current.url}
          cover={current}
          label={label}
          priority
          className="aspect-video w-full object-contain"
        />
      </div>
      {media.length === 0 ? (
        <figcaption className="text-xs text-muted-foreground">
          {pl.showcase.githubCoverNote}
        </figcaption>
      ) : (
        <figcaption className="sr-only">{current.alt}</figcaption>
      )}
      {media.length > 1 ? (
        <ul className="flex flex-wrap gap-2">
          {media.map((item, i) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={pl.showcase.showImage(i + 1, media.length)}
                aria-pressed={i === index}
                className={cn(
                  "overflow-hidden rounded border-2 focus-visible:outline focus-visible:outline-3 focus-visible:outline-ring",
                  i === index
                    ? "border-primary"
                    : "border-transparent opacity-80 hover:opacity-100",
                )}
              >
                <Image
                  src={item.url}
                  alt=""
                  width={item.width}
                  height={item.height}
                  unoptimized
                  className="h-16 w-28 object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </figure>
  );
}
