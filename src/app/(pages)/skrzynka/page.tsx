import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/components/ui/utils";
import { SignInPrompt } from "@/features/auth/SignInPrompt";
import { formatDateTime } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import { InboxStatusControls } from "@/features/inbox/InboxStatusControls";
import { CopyLinkedinButton } from "@/features/projects/CopyLinkedinButton";
import { ModeBadge, ReadinessBadge } from "@/features/projects/ProjectBadges";
import { listOwnerProjects } from "@/server/projects";
import { listInbox } from "@/server/requests";
import { getCurrentAuthor } from "@/server/session";
import { inboxQuerySchema, REQUEST_STATUSES } from "@/server/validation";

export const metadata: Metadata = {
  title: `${pl.inbox.title} — ${pl.brand.name}`,
};

const STATUS_BADGE = {
  NEW: "default",
  ACCEPTED: "accent",
  REJECTED: "outline",
} as const;

export default async function InboxPage(props: PageProps<"/skrzynka">) {
  const author = await getCurrentAuthor();
  if (!author) {
    return (
      <SignInPrompt title={pl.inbox.title} lead={pl.inbox.signInLead} redirectTo="/skrzynka" />
    );
  }

  const raw = await props.searchParams;
  const { status } = inboxQuerySchema.parse({
    status: Array.isArray(raw.status) ? raw.status[0] : raw.status,
  });
  const [items, projects] = await Promise.all([
    listInbox(author.id, status),
    listOwnerProjects(author.id, { includeDrafts: true }),
  ]);

  const filters: { label: string; href: string; active: boolean }[] = [
    { label: pl.inbox.all, href: "/skrzynka", active: !status },
    ...REQUEST_STATUSES.map((value) => ({
      label: pl.requestStatus[value],
      href: `/skrzynka?status=${value}`,
      active: status === value,
    })),
  ];

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{pl.inbox.title}</h1>
        <p className="max-w-3xl text-muted-foreground">{pl.inbox.lead}</p>
      </header>

      <section aria-labelledby="inbox-requests" className="space-y-4">
        <h2 id="inbox-requests" className="sr-only">
          {pl.inbox.title}
        </h2>
        <nav aria-label={pl.inbox.filterLabel} className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Link
              key={filter.href}
              href={filter.href}
              aria-current={filter.active ? "page" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 text-sm font-medium",
                filter.active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-secondary",
              )}
            >
              {filter.label}
            </Link>
          ))}
        </nav>

        {items.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-6">{pl.inbox.empty}</p>
        ) : (
          <ul className="space-y-4">
            {items.map((item) => (
              <li key={item.id}>
                <Card>
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={STATUS_BADGE[item.status]}>
                        {pl.requestStatus[item.status]}
                      </Badge>
                      <Badge variant="secondary">
                        {pl.inbox.action}: {pl.requestActions[item.action]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {pl.inbox.received} {formatDateTime(item.createdAt)} ·{" "}
                        {item.emailNotificationSent ? pl.inbox.emailSent : pl.inbox.emailNotSent}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold">
                      {item.requesterName}{" "}
                      <span className="text-base font-normal text-muted-foreground">
                        · {pl.inbox.project}:{" "}
                        <Link href={`/projekty/${item.projectSlug}`} className="underline">
                          {item.projectTitle}
                        </Link>
                      </span>
                    </h3>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="whitespace-pre-line text-sm">{item.message}</p>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button asChild variant="outline" size="sm">
                        <a
                          href={`mailto:${item.requesterEmail}?subject=${encodeURIComponent(`Abandoned Projects: ${item.projectTitle}`)}`}
                        >
                          <Mail className="h-4 w-4" aria-hidden="true" />
                          {pl.inbox.replyByEmail}: {item.requesterEmail}
                        </a>
                      </Button>
                      <InboxStatusControls
                        requestId={item.id}
                        status={item.status}
                        projectTitle={item.projectTitle}
                      />
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="my-projects" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="my-projects" className="text-2xl font-semibold">
              {pl.inbox.myProjectsTitle}
            </h2>
            <p className="text-muted-foreground">{pl.inbox.myProjectsLead}</p>
          </div>
          <Button asChild variant="secondary">
            <Link href="/dodaj">{pl.nav.addProject}</Link>
          </Button>
        </div>
        {projects.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-6">{pl.inbox.myProjectsEmpty}</p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2">
            {projects.map((project) => (
              <li key={project.id}>
                <Card className="flex h-full flex-col">
                  <CardHeader className="gap-2">
                    <div className="flex flex-wrap gap-2">
                      {!project.published ? (
                        <Badge variant="accent">{pl.showcase.draftBadge}</Badge>
                      ) : null}
                      <ModeBadge mode={project.mode} />
                      <ReadinessBadge readiness={project.readiness} />
                    </div>
                    <CardTitle>
                      <Link
                        href={`/projekty/${project.slug}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {project.title}
                      </Link>
                    </CardTitle>
                    <CardDescription className="line-clamp-2">{project.summary}</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto space-y-3">
                    <blockquote className="line-clamp-4 whitespace-pre-line rounded-md border border-border bg-secondary p-3 text-sm text-secondary-foreground">
                      {project.linkedinText}
                    </blockquote>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild size="sm">
                        <Link href={`/projekty/${project.slug}/edytuj`}>
                          {pl.showcase.myProjectsEdit}
                        </Link>
                      </Button>
                      <CopyLinkedinButton text={project.linkedinText} />
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
