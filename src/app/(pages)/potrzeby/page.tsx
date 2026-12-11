import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SignInButtons } from "@/features/auth/SignInButtons";
import { formatDate } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import { NeedForm } from "@/features/needs/NeedForm";
import { NeedResponseForm } from "@/features/needs/NeedResponseForm";
import { AuthorChip } from "@/features/projects/AuthorChip";
import { TaxonomyBadges } from "@/features/projects/ProjectBadges";
import { listOpenNeeds } from "@/server/needs";
import { AUDIENCES, CATEGORIES } from "@/server/taxonomy";
import { needListQuerySchema } from "@/server/validation";
import { listOwnerProjects } from "@/server/projects";
import { getCurrentAuthor } from "@/server/session";

export const metadata: Metadata = {
  title: `${pl.needs.boardTitle} — ${pl.brand.name}`,
};

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.slice(0, 2000) ?? "";
}

export default async function NeedsBoardPage(props: PageProps<"/potrzeby">) {
  const raw = await props.searchParams;
  const filters = needListQuerySchema.parse({
    category: firstValue(raw.category) || undefined,
    audience: firstValue(raw.audience) || undefined,
  });
  const [needs, author] = await Promise.all([listOpenNeeds(filters), getCurrentAuthor()]);
  const fromSearch = Boolean(firstValue(raw.opis) || firstValue(raw.tytul));
  const justPublished = firstValue(raw.dodano) === "1";
  const myProjects = author
    ? (await listOwnerProjects(author.id)).map((project) => ({
        id: project.id,
        title: project.title,
      }))
    : [];

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{pl.needs.boardTitle}</h1>
        <p className="max-w-3xl text-muted-foreground">{pl.needs.boardLead}</p>
        <p className="text-sm text-muted-foreground">{pl.needs.privacyNotice}</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-5">
        <section
          id="otwarte-potrzeby"
          aria-labelledby="needs-list-title"
          className="scroll-mt-6 space-y-4 lg:col-span-3"
        >
          <h2 id="needs-list-title" className="text-xl font-semibold">
            {pl.needs.listHeading}
          </h2>
          <form
            method="get"
            action="/potrzeby#otwarte-potrzeby"
            aria-label={pl.needs.filterLabel}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3"
          >
            <div className="space-y-1">
              <Label htmlFor="needs-category">{pl.catalogue.categoryLabel}</Label>
              <Select id="needs-category" name="category" defaultValue={filters.category ?? ""}>
                <option value="">{pl.catalogue.any}</option>
                {CATEGORIES.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="needs-audience">{pl.catalogue.audienceLabel}</Label>
              <Select id="needs-audience" name="audience" defaultValue={filters.audience ?? ""}>
                <option value="">{pl.catalogue.any}</option>
                {AUDIENCES.map((audience) => (
                  <option key={audience.slug} value={audience.slug}>
                    {audience.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="outline">
              {pl.catalogue.apply}
            </Button>
          </form>
          {needs.length === 0 ? (
            <p className="rounded-lg border border-border bg-card p-6">{pl.needs.empty}</p>
          ) : (
            <ul className="space-y-4">
              {needs.map((need) => (
                <li key={need.id}>
                  <Card>
                    <CardHeader className="gap-2">
                      <h3 className="text-lg font-semibold leading-snug">{need.title}</h3>
                      <CardDescription className="whitespace-pre-line text-foreground">
                        {need.description}
                      </CardDescription>
                      <TaxonomyBadges
                        subcategories={need.subcategories}
                        audiences={need.audiences}
                      />
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {need.tags.map((tag) => (
                          <Badge key={tag}>{tag}</Badge>
                        ))}
                        <span>{formatDate(need.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{pl.needs.responses(need.responseCount)}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {need.responses.length > 0 ? (
                        <ul className="space-y-3">
                          {need.responses.map((response) => (
                            <li
                              key={response.id}
                              className="space-y-2 rounded-md border border-border bg-accent p-3 text-sm text-accent-foreground"
                            >
                              <p className="flex flex-wrap items-center gap-2">
                                <AuthorChip author={response.author} />
                                <span>{pl.needs.responseBy}:</span>
                              </p>
                              <p>{response.message}</p>
                              <p className="flex flex-wrap gap-3 text-xs">
                                {response.projectSlug ? (
                                  <Link
                                    href={`/projekty/${response.projectSlug}`}
                                    className="font-medium underline"
                                  >
                                    {pl.needs.linkedProject}: {response.projectTitle}
                                  </Link>
                                ) : null}
                                {response.repoUrl ? (
                                  <a
                                    href={response.repoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="break-all underline"
                                  >
                                    {pl.needs.linkedRepo}:{" "}
                                    {response.repoUrl.replace(/^https?:\/\//, "")}
                                  </a>
                                ) : null}
                              </p>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {author ? <NeedResponseForm needId={need.id} projects={myProjects} /> : null}
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          {!author && needs.length > 0 ? (
            <div className="space-y-2 rounded-lg border border-border bg-card p-4">
              <p className="text-sm">{pl.needs.signInToRespond}</p>
              <SignInButtons redirectTo="/potrzeby" size="sm" />
            </div>
          ) : null}
        </section>

        <section
          id="nowa-potrzeba"
          aria-labelledby="need-form-title"
          className="scroll-mt-6 lg:col-span-2"
        >
          {fromSearch ? (
            <Card className="lg:sticky lg:top-6">
              <CardHeader>
                <CardTitle id="need-form-title">{pl.needs.formTitle}</CardTitle>
                <CardDescription>{pl.needs.formLead}</CardDescription>
              </CardHeader>
              <CardContent>
                <NeedForm
                  initialTitle={firstValue(raw.tytul).slice(0, 140)}
                  initialDescription={firstValue(raw.opis)}
                  initialSubcategory={firstValue(raw.kategoria)}
                  initialAudience={firstValue(raw.dla)}
                />
              </CardContent>
            </Card>
          ) : (
            // A need is published only after the search found nothing in the catalogue or on GitHub.
            <Card className="lg:sticky lg:top-6">
              <CardHeader>
                <CardTitle id="need-form-title">{pl.needs.addViaSearchTitle}</CardTitle>
                <CardDescription>{pl.needs.addViaSearchBody}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {justPublished ? (
                  <Alert variant="success" role="status">
                    {pl.needs.published}
                  </Alert>
                ) : null}
                <Button asChild>
                  <Link href="/#szukaj">{pl.needs.addViaSearchCta}</Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
