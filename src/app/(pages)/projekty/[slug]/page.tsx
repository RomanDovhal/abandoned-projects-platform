import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CircleCheck,
  CircleDashed,
  ExternalLink,
  ListChecks,
  MonitorPlay,
  Pencil,
  Scale,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import { ProjectAuthor } from "@/features/projects/AuthorChip";
import { CopyLinkedinButton } from "@/features/projects/CopyLinkedinButton";
import {
  LicenceBadge,
  ModeBadge,
  ReadinessBadge,
  SourceBadge,
  TagList,
  TaxonomyBadges,
} from "@/features/projects/ProjectBadges";
import { SignInButtons } from "@/features/auth/SignInButtons";
import { ClaimProjectBox } from "@/features/projects/ClaimProjectBox";
import { ProjectGallery } from "@/features/projects/ProjectGallery";
import { StageTimeline } from "@/features/projects/StageTimeline";
import { RequestForm } from "@/features/requests/RequestForm";
import { getLicenceInfo, licenceSummary } from "@/server/licences";
import { canClaimHarvested, getOwnedProject, getProjectBySlug } from "@/server/projects";
import { getCurrentAuthor } from "@/server/session";

export async function generateMetadata(props: PageProps<"/projekty/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const project = await getProjectBySlug(slug);
  if (!project) return { title: `${pl.errors.notFoundTitle} — ${pl.brand.name}` };
  return {
    title: `${project.title} — ${pl.brand.name}`,
    description: project.summary,
    openGraph: { title: project.title, description: project.summary, type: "article" },
  };
}

export default async function ProjectPage(props: PageProps<"/projekty/[slug]">) {
  const { slug } = await props.params;
  const author = await getCurrentAuthor();
  // Drafts and hidden projects are visible to their owner only.
  const project =
    (await getProjectBySlug(slug)) ?? (author ? await getOwnedProject(author.id, slug) : null);
  if (!project) notFound();
  const isOwner = Boolean(author && project.owner?.id === author.id);
  const paragraphs = project.description.split(/\n\s*\n/).filter((part) => part.trim());
  const fromGithub = project.source === "GITHUB";
  const githubOwner = project.github?.ownerLogin ?? project.repoFullName.split("/")[0] ?? "";
  const licence = getLicenceInfo(project.licence);
  const issuesUrl = `${project.repoUrl.replace(/\/$/, "")}/issues`;

  return (
    <article className="space-y-8">
      <Link
        href="/projekty"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {pl.projectCard.backToCatalogue}
      </Link>

      {!project.published ? (
        <Alert variant="info" role="status">
          {pl.showcase.draftBanner}
        </Alert>
      ) : null}

      <header className="space-y-4">
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          {pl.projectCard.experienceCard}
        </p>
        <div className="flex flex-wrap gap-2">
          <SourceBadge source={project.source} />
          {fromGithub ? null : <ModeBadge mode={project.mode} />}
          <ReadinessBadge readiness={project.readiness} />
          <LicenceBadge licence={project.licence} />
        </div>
        <h1 className="max-w-4xl text-3xl font-bold tracking-tight sm:text-4xl">{project.title}</h1>
        <p className="max-w-3xl text-lg text-muted-foreground">{project.summary}</p>
        {fromGithub ? (
          <p className="text-sm text-muted-foreground">{pl.projectCard.sourceGithubShort}</p>
        ) : null}
        <TaxonomyBadges subcategories={project.subcategories} audiences={project.audiences} />
        <div className="flex flex-wrap items-center gap-4">
          <ProjectAuthor project={project} />
          <span className="text-sm text-muted-foreground">
            {pl.projectCard.published(formatDate(project.createdAt))}
          </span>
        </div>
        <div className="flex flex-wrap gap-3">
          {fromGithub ? (
            <Button asChild size="lg">
              <a href={issuesUrl} target="_blank" rel="noopener noreferrer">
                {pl.projectCard.contactOnGithub}
              </a>
            </Button>
          ) : (
            <Button asChild size="lg">
              <a href="#zapytanie">{pl.requestActions[project.mode]}</a>
            </Button>
          )}
          {project.demoUrl ? (
            <Button asChild size="lg" variant="outline">
              <a href={project.demoUrl} target="_blank" rel="noopener noreferrer">
                <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                {pl.showcase.tryDemo}
              </a>
            </Button>
          ) : null}
          <Button asChild size="lg" variant="outline">
            <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              {pl.projectCard.openGithub}
            </a>
          </Button>
          {isOwner ? (
            <Button asChild size="lg" variant="secondary">
              <Link href={`/projekty/${project.slug}/edytuj`}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                {pl.showcase.editProject}
              </Link>
            </Button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <ProjectGallery
            media={project.media}
            cover={project.cover}
            label={project.repoFullName}
          />

          {project.videoEmbedUrl ? (
            <section aria-labelledby="project-video" className="space-y-2">
              <h2 id="project-video" className="text-lg font-semibold">
                {pl.showcase.video}
              </h2>
              <div className="aspect-video overflow-hidden rounded-lg border border-border bg-black">
                <iframe
                  src={project.videoEmbedUrl}
                  title={pl.showcase.videoTitle(project.title)}
                  loading="lazy"
                  allow="fullscreen; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  className="h-full w-full"
                />
              </div>
            </section>
          ) : null}

          {paragraphs.length > 0 ? (
            <section aria-labelledby="project-description" className="space-y-3">
              <h2 id="project-description" className="text-lg font-semibold">
                {pl.showcase.descriptionHeading}
              </h2>
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="max-w-3xl whitespace-pre-line leading-relaxed">
                  {paragraph.trim()}
                </p>
              ))}
            </section>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="bg-accent text-accent-foreground">
              <CardHeader>
                <CardTitle>{pl.match.whatWorksHeading}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {project.whatWorks.map((item) => (
                    <li key={item} className="flex gap-2">
                      <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{pl.match.whatMissingHeading}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {project.whatMissing.map((item) => (
                    <li key={item} className="flex gap-2">
                      <CircleDashed className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Scale className="h-5 w-5" aria-hidden="true" />
                {pl.projectCard.licenceRights}
              </CardTitle>
              <CardDescription>
                {licence.kind === "unknown"
                  ? pl.import.licenceOther
                  : `${licence.name} (${licence.spdx})`}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {licenceSummary(project.licence).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">{pl.projectCard.licenceDisclaimer}</p>
            </CardContent>
          </Card>

          {fromGithub ? (
            <div className="space-y-4">
              <Alert variant="info">
                <h2 className="font-semibold">{pl.projectCard.sourceGithubTitle}</h2>
                <p className="mt-1">{pl.projectCard.sourceGithubBody}</p>
              </Alert>
              <ClaimProjectBox
                slug={project.slug}
                ownerLogin={githubOwner}
                signIn={
                  <SignInButtons redirectTo={`/projekty/${project.slug}#przejmij`} size="sm" />
                }
                viewer={
                  !author
                    ? "anonymous"
                    : canClaimHarvested(author.githubLogin, {
                          source: project.source,
                          githubOwnerLogin: githubOwner,
                          repoFullName: project.repoFullName,
                        })
                      ? "owner"
                      : "other"
                }
              />
            </div>
          ) : !project.published ? null : (
            <Card id="zapytanie" className="scroll-mt-6">
              <CardHeader>
                <CardTitle>{pl.requestForm.title}</CardTitle>
                <CardDescription>{pl.requestForm.lead}</CardDescription>
              </CardHeader>
              <CardContent>
                <RequestForm projectId={project.id} projectMode={project.mode} />
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{pl.showcase.stageHeading}</CardTitle>
            </CardHeader>
            <CardContent>
              <StageTimeline readiness={project.readiness} />
            </CardContent>
          </Card>

          {project.requirements.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ListChecks className="h-5 w-5" aria-hidden="true" />
                  {pl.showcase.requirementsHeading}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {project.requirements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>{pl.projectCard.details}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4 text-sm">
                {project.tags.length > 0 ? (
                  <div className="space-y-1">
                    <dt className="font-medium text-muted-foreground">{pl.projectCard.tags}</dt>
                    <dd>
                      <TagList tags={project.tags} label={pl.projectCard.tags} />
                    </dd>
                  </div>
                ) : null}
                <div className="space-y-1">
                  <dt className="font-medium text-muted-foreground">{pl.projectCard.stack}</dt>
                  <dd>{project.stack.join(", ")}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="font-medium text-muted-foreground">{pl.projectCard.licence}</dt>
                  <dd>{licence.kind === "unknown" ? project.licence : licence.name}</dd>
                </div>
                {project.github.stars !== null ? (
                  <div className="space-y-1">
                    <dt className="font-medium text-muted-foreground">{pl.projectCard.github}</dt>
                    <dd>{pl.projectCard.stars(project.github.stars)}</dd>
                  </div>
                ) : null}
                {project.github.language ? (
                  <div className="space-y-1">
                    <dt className="font-medium text-muted-foreground">{pl.projectCard.language}</dt>
                    <dd>{project.github.language}</dd>
                  </div>
                ) : null}
                {project.github.pushedAt ? (
                  <div className="space-y-1">
                    <dt className="font-medium text-muted-foreground">
                      {pl.projectCard.lastActivity}
                    </dt>
                    <dd>{formatDate(project.github.pushedAt)}</dd>
                  </div>
                ) : null}
                <div className="space-y-1">
                  <dt className="font-medium text-muted-foreground">{pl.projectCard.mode}</dt>
                  <dd>{pl.modes[project.mode]}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="font-medium text-muted-foreground">{pl.projectCard.readiness}</dt>
                  <dd>{pl.readiness[project.readiness]}</dd>
                </div>
                <div className="space-y-1">
                  <dt className="font-medium text-muted-foreground">{pl.projectCard.github}</dt>
                  <dd>
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all underline"
                    >
                      {project.repoFullName}
                    </a>
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {fromGithub ? null : (
            <Card>
              <CardHeader>
                <CardTitle>{pl.projectCard.linkedinHeading}</CardTitle>
                <CardDescription>{pl.projectCard.linkedinLead}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <blockquote className="whitespace-pre-line rounded-md border border-border bg-secondary p-3 text-sm text-secondary-foreground">
                  {project.linkedinText}
                </blockquote>
                <CopyLinkedinButton text={project.linkedinText} />
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </article>
  );
}
