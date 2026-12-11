import { FolderGit2, UserCheck } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { pl } from "@/features/i18n/pl";
import type {
  HandoverModeValue,
  ProjectSourceValue,
  ReadinessLevelValue,
} from "@/server/api-types";
import { getLicenceInfo, licenceSummary } from "@/server/licences";
import { audienceName, subcategoryName } from "@/server/taxonomy";

export function ModeBadge({ mode }: { mode: HandoverModeValue }) {
  return (
    <Badge variant="default">
      <span className="sr-only">{pl.projectCard.mode}: </span>
      {pl.modes[mode]}
    </Badge>
  );
}

export function ReadinessBadge({ readiness }: { readiness: ReadinessLevelValue }) {
  return (
    <Badge variant="outline">
      <span className="sr-only">{pl.projectCard.readiness}: </span>
      {pl.readiness[readiness]}
    </Badge>
  );
}

/** "Od autora" (author listed it) vs "Znalezione na GitHubie" (auto-described, author not here). */
export function SourceBadge({ source }: { source: ProjectSourceValue }) {
  if (source === "GITHUB") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-dashed"
        title={pl.projectCard.sourceGithubShort}
      >
        <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
        {pl.projectCard.sourceGithub}
      </Badge>
    );
  }
  return (
    <Badge variant="default" className="gap-1" title={pl.projectCard.sourceAuthorTitle}>
      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
      {pl.projectCard.sourceAuthor}
    </Badge>
  );
}

/** Card frame per source, so both kinds are distinguishable at a glance (not by colour alone). */
export function sourceCardClass(source: ProjectSourceValue): string {
  return source === "GITHUB"
    ? "border-dashed border-border bg-secondary/40"
    : "border-2 border-primary/60 shadow-sm";
}

/** Licence id plus the single most important right ("można w firmie" / "tylko niekomercyjnie"). */
export function LicenceBadge({ licence }: { licence: string }) {
  const info = getLicenceInfo(licence);
  const headline = licenceSummary(licence)[0] ?? "";
  return (
    <Badge variant="outline" title={headline}>
      <span className="sr-only">{pl.projectCard.licence}: </span>
      {info.kind === "unknown" ? pl.import.licenceOther : info.spdx}
      {info.kind !== "unknown" ? (
        <span className="ml-1 font-normal text-muted-foreground">
          · {info.commercialUse ? "także w firmie" : "niekomercyjnie"}
        </span>
      ) : null}
    </Badge>
  );
}

/** Subcategories (linking to the filtered catalogue) and audiences. */
export function TaxonomyBadges({
  subcategories,
  audiences,
  highlight = [],
  linked = true,
}: {
  subcategories: readonly string[];
  audiences: readonly string[];
  highlight?: readonly string[];
  linked?: boolean;
}) {
  if (subcategories.length === 0 && audiences.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {subcategories.length > 0 ? (
        <ul aria-label={pl.projectCard.categories} className="flex flex-wrap gap-1.5">
          {subcategories.map((slug) => (
            <li key={slug}>
              <Badge variant={highlight.includes(slug) ? "default" : "secondary"}>
                {linked ? (
                  <Link
                    href={`/projekty?subcategory=${slug}`}
                    className="underline-offset-2 hover:underline focus-visible:underline"
                  >
                    {subcategoryName(slug)}
                  </Link>
                ) : (
                  subcategoryName(slug)
                )}
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
      {audiences.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium">{pl.projectCard.audiences}:</span>{" "}
          {audiences.map(audienceName).join(", ")}
        </p>
      ) : null}
    </div>
  );
}

export function TagList({ tags, label }: { tags: readonly string[]; label: string }) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label={label} className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <li key={tag}>
          <Badge>{tag}</Badge>
        </li>
      ))}
    </ul>
  );
}
