"use client";

import * as React from "react";
import Link from "next/link";
import { CircleCheck, CircleDashed, Search } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatScore } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import {
  LicenceBadge,
  ModeBadge,
  ReadinessBadge,
  SourceBadge,
  sourceCardClass,
  TaxonomyBadges,
} from "@/features/projects/ProjectBadges";
import { CoverImage } from "@/features/projects/CoverImage";
import { cn } from "@/components/ui/utils";
import type { GitHubDiscoveryResponse, MatchItem, MatchResponse } from "@/server/api-types";
import { audienceName, subcategoryName } from "@/server/taxonomy";
import { needBoardHref } from "./links";

/** State of the live GitHub search that tops up thin catalogue results. */
export type DiscoveryState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "done"; result: GitHubDiscoveryResponse };

function Interpretation({ result }: { result: MatchResponse }) {
  const labels = [
    ...result.interpretation.subcategories.map(subcategoryName),
    ...result.interpretation.audiences.map(audienceName),
  ];
  if (labels.length === 0) return null;
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{pl.match.understoodAs}</span>{" "}
      {labels.map((label, index) => (
        <React.Fragment key={label}>
          {index > 0 ? ", " : null}
          <span className="font-medium">{label}</span>
        </React.Fragment>
      ))}
    </p>
  );
}

export function MatchResults({
  result,
  discovery,
  headingRef,
}: {
  result: MatchResponse;
  discovery: DiscoveryState;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const githubPending = discovery.kind === "loading";
  const existingIds = new Set(result.matches.map((match) => match.project.id));
  const extra =
    discovery.kind === "done"
      ? discovery.result.matches.filter((match) => !existingIds.has(match.project.id))
      : [];
  const inCatalogue = result.matches.length > 0;
  const nothingAnywhere = !inCatalogue && extra.length === 0 && !githubPending;

  return (
    <div className="space-y-6">
      {inCatalogue ? (
        <div className="space-y-4">
          <div>
            <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
              {pl.match.resultsHeading}
            </h2>
            <p className="text-sm text-muted-foreground">
              {pl.match.resultsCount(result.matches.length)}
            </p>
            <Interpretation result={result} />
          </div>
          <ol className="space-y-4">
            {result.matches.map((match, index) => (
              <li key={match.project.id}>
                <MatchCard match={match} rank={index + 1} />
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <Alert variant="info" className="space-y-3 p-5">
          <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
            {extra.length > 0 ? pl.match.noCatalogueMatchTitle : pl.match.noMatchTitle}
          </h2>
          <Interpretation result={result} />
          {nothingAnywhere ? (
            <>
              <p>{pl.match.noMatchBody}</p>
              <Button asChild>
                <Link href={needBoardHref(result)}>{pl.match.publishNeedCta}</Link>
              </Button>
            </>
          ) : null}
        </Alert>
      )}

      {githubPending ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Search className="h-4 w-4 animate-pulse" aria-hidden="true" />
          {pl.match.githubSearching}
        </p>
      ) : null}

      {extra.length > 0 ? (
        <section aria-labelledby="github-found" className="space-y-4">
          <div>
            <h2 id="github-found" className="text-xl font-semibold">
              {pl.match.githubFoundHeading}
            </h2>
            <p className="text-sm text-muted-foreground">{pl.match.githubFoundLead}</p>
          </div>
          <ol className="space-y-4">
            {extra.map((match, index) => (
              <li key={match.project.id}>
                <MatchCard match={match} rank={result.matches.length + index + 1} />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {inCatalogue && discovery.kind === "failed" ? (
        <p className="text-sm text-muted-foreground">{pl.match.githubFailed}</p>
      ) : null}
      {inCatalogue &&
      discovery.kind === "done" &&
      discovery.result.searchedGitHub &&
      extra.length === 0 ? (
        <p className="text-sm text-muted-foreground">{pl.match.githubNothing}</p>
      ) : null}
    </div>
  );
}

function MatchCard({ match, rank }: { match: MatchItem; rank: number }) {
  const { project } = match;
  const fromGithub = project.source === "GITHUB";
  return (
    <Card className={cn("overflow-hidden", sourceCardClass(project.source))}>
      <CardHeader className="gap-3 sm:flex-row sm:items-start">
        <CoverImage
          cover={project.cover}
          alt=""
          label={project.repoFullName}
          className={cn(
            "aspect-[2/1] w-full shrink-0 rounded-md border border-border bg-secondary object-cover sm:w-48",
            fromGithub && "opacity-90 saturate-50",
          )}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">#{rank}</Badge>
            <Badge variant="outline">
              {pl.match.scoreLabel}: {formatScore(match.score)}
            </Badge>
            <SourceBadge source={project.source} />
            {fromGithub ? null : <ModeBadge mode={project.mode} />}
            <ReadinessBadge readiness={project.readiness} />
            <LicenceBadge licence={project.licence} />
          </div>
          <CardTitle className="text-xl">{project.title}</CardTitle>
          <CardDescription>{project.summary}</CardDescription>
          <TaxonomyBadges
            subcategories={project.subcategories}
            audiences={project.audiences}
            highlight={match.matchedSubcategories}
          />
          {fromGithub ? (
            <p className="text-xs text-muted-foreground">{pl.projectCard.sourceGithubShort}</p>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">{match.explanation}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-border bg-accent p-4 text-accent-foreground">
            <h3 className="mb-2 font-semibold">{pl.match.whatWorksHeading}</h3>
            <ul className="space-y-1.5 text-sm">
              {match.coJuzMa.map((item) => (
                <li key={item} className="flex gap-2">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-border bg-secondary p-4 text-secondary-foreground">
            <h3 className="mb-2 font-semibold">{pl.match.whatMissingHeading}</h3>
            {match.czegoBrakuje.length > 0 ? (
              <ul className="space-y-1.5 text-sm">
                {match.czegoBrakuje.map((item) => (
                  <li key={item} className="flex gap-2">
                    <CircleDashed className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm">{pl.match.nothingMissing}</p>
            )}
          </div>
        </div>
        <Button asChild>
          <Link
            href={
              project.source === "GITHUB"
                ? `/projekty/${project.slug}`
                : `/projekty/${project.slug}#zapytanie`
            }
          >
            {project.source === "GITHUB" ? pl.match.openGithubProject : pl.match.openProject}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
