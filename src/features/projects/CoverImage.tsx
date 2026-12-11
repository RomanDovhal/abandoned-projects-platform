"use client";

import * as React from "react";
import Image from "next/image";
import { FolderGit2 } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { ProjectCover } from "@/server/api-types";

/** Project cover with a neutral placeholder when the image cannot load (e.g. GitHub rate limit). */
export function CoverImage({
  cover,
  alt = cover.alt,
  label,
  className,
  priority,
}: {
  cover: Pick<ProjectCover, "url" | "alt" | "width" | "height">;
  alt?: string;
  /** Text shown on the placeholder, e.g. the repository name. */
  label: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = React.useState(false);
  if (failed) {
    return (
      <div
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn(
          "flex flex-col items-center justify-center gap-2 bg-secondary p-4 text-center text-sm text-muted-foreground",
          className,
        )}
      >
        <FolderGit2 className="h-8 w-8" aria-hidden="true" />
        <span className="line-clamp-2 break-all font-medium">{label}</span>
      </div>
    );
  }
  return (
    <Image
      src={cover.url}
      alt={alt}
      width={cover.width}
      height={cover.height}
      unoptimized
      priority={priority}
      loading={priority ? undefined : "lazy"}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
