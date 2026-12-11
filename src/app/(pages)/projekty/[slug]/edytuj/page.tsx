import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, CircleDashed, ExternalLink } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SignInPrompt } from "@/features/auth/SignInPrompt";
import { pl } from "@/features/i18n/pl";
import { MediaManager } from "@/features/projects/MediaManager";
import { EditProjectForm, PublishToggle } from "@/features/projects/ProjectEditPanels";
import { getOwnedProject } from "@/server/projects";
import { getCurrentAuthor } from "@/server/session";
import { cardCompleteness } from "@/server/showcase";

export const metadata: Metadata = {
  title: `${pl.showcase.editTitle} — ${pl.brand.name}`,
  robots: { index: false },
};

export default async function EditProjectPage(props: PageProps<"/projekty/[slug]/edytuj">) {
  const { slug } = await props.params;
  const search = await props.searchParams;
  const author = await getCurrentAuthor();
  if (!author) {
    return (
      <SignInPrompt
        title={pl.showcase.editTitle}
        lead={pl.import.signInLead}
        redirectTo={`/projekty/${slug}/edytuj`}
      />
    );
  }

  const project = await getOwnedProject(author.id, slug);
  if (!project) notFound();
  const completeness = cardCompleteness({ ...project, mediaCount: project.media.length });
  const isNew = search.nowy === "1";

  return (
    <div className="space-y-8">
      <Link
        href="/skrzynka"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {pl.inbox.myProjectsTitle}
      </Link>

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {pl.showcase.editTitle}: {project.title}
        </h1>
        <p className="max-w-3xl text-muted-foreground">{pl.showcase.editLead}</p>
        <Button asChild variant="outline">
          <Link href={`/projekty/${project.slug}`}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {pl.showcase.preview}
          </Link>
        </Button>
        {isNew && !project.published ? (
          <Alert variant="success" role="status">
            {pl.showcase.newProjectNotice}
          </Alert>
        ) : null}
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card id="zdjecia">
            <CardHeader>
              <CardTitle>{pl.showcase.sectionMedia}</CardTitle>
            </CardHeader>
            <CardContent>
              <MediaManager slug={project.slug} initial={project.media} />
            </CardContent>
          </Card>
          <EditProjectForm project={project} />
        </div>

        <aside className="space-y-6">
          <Card className="lg:sticky lg:top-6">
            <CardHeader>
              <CardTitle>{pl.showcase.publishHeading}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <PublishToggle slug={project.slug} published={project.published} />
              <div className="space-y-2">
                <h2 className="font-semibold">
                  {pl.showcase.completenessHeading}: {completeness.percent}%
                </h2>
                <CardDescription>{pl.showcase.completenessLead}</CardDescription>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={completeness.percent}
                  aria-label={pl.showcase.completenessHeading}
                  className="h-2 overflow-hidden rounded-full bg-secondary"
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${completeness.percent}%` }}
                  />
                </div>
                <ul className="space-y-1.5 text-sm">
                  {completeness.items.map((item) => (
                    <li key={item.key} className="flex gap-2">
                      {item.done ? (
                        <CircleCheck
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : (
                        <CircleDashed className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span className={item.done ? "" : "text-muted-foreground"}>
                        <span className="sr-only">{item.done ? "✓ " : "✗ "}</span>
                        {pl.showcase.completeness[item.key]}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
