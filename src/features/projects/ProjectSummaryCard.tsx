import Link from "next/link";
import { CoverImage } from "./CoverImage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/components/ui/utils";
import { pl } from "@/features/i18n/pl";
import type { ProjectSummary } from "@/server/api-types";
import { ProjectAuthor } from "./AuthorChip";
import {
  LicenceBadge,
  ModeBadge,
  ReadinessBadge,
  SourceBadge,
  sourceCardClass,
  TaxonomyBadges,
} from "./ProjectBadges";

export function ProjectSummaryCard({ project }: { project: ProjectSummary }) {
  const fromGithub = project.source === "GITHUB";
  return (
    <Card className={cn("flex h-full flex-col overflow-hidden", sourceCardClass(project.source))}>
      <CoverImage
        cover={project.cover}
        alt=""
        label={project.repoFullName}
        className={cn(
          "aspect-[2/1] w-full border-b border-border bg-secondary object-cover",
          fromGithub && "opacity-90 saturate-50",
        )}
      />
      <CardHeader className="gap-2">
        <div className="flex flex-wrap gap-2">
          <SourceBadge source={project.source} />
          {fromGithub ? null : <ModeBadge mode={project.mode} />}
          <ReadinessBadge readiness={project.readiness} />
          <LicenceBadge licence={project.licence} />
        </div>
        <CardTitle>
          <Link
            href={`/projekty/${project.slug}`}
            className="text-foreground underline-offset-4 hover:underline"
          >
            {project.title}
          </Link>
        </CardTitle>
        <CardDescription className="line-clamp-3">{project.summary}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto space-y-3">
        <TaxonomyBadges subcategories={project.subcategories} audiences={project.audiences} />
        <ProjectAuthor project={project} />
        {fromGithub ? (
          <p className="text-xs text-muted-foreground">{pl.projectCard.sourceGithubShort}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
