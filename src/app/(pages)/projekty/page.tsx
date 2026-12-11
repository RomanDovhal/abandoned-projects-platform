import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { buildQuery } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import { ProjectSummaryCard } from "@/features/projects/ProjectSummaryCard";
import { LICENCE_FILTERS, LICENCE_FILTER_KEYS } from "@/server/licences";
import { catalogueTaxonomyCounts, listProjects } from "@/server/projects";
import { AUDIENCES, CATEGORIES, getCategory } from "@/server/taxonomy";
import {
  HANDOVER_MODES,
  PROJECT_SOURCES,
  projectListQuerySchema,
  READINESS_LEVELS,
} from "@/server/validation";

export const metadata: Metadata = {
  title: `${pl.catalogue.title} — ${pl.brand.name}`,
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const FILTER_KEYS = [
  "tag",
  "q",
  "category",
  "subcategory",
  "audience",
  "licence",
  "source",
  "mode",
  "readiness",
  "page",
] as const;

export default async function CataloguePage(props: PageProps<"/projekty">) {
  const raw = await props.searchParams;
  const filters = projectListQuerySchema.parse(
    Object.fromEntries(FILTER_KEYS.map((key) => [key, firstValue(raw[key])])),
  );

  const [result, counts] = await Promise.all([listProjects(filters), catalogueTaxonomyCounts()]);
  const pages = Math.max(1, Math.ceil(result.total / result.limit));
  const hasFilters = FILTER_KEYS.some((key) => key !== "page" && filters[key] !== undefined);
  const pageHref = (page: number) =>
    `/projekty${buildQuery({ ...filters, limit: undefined, page: page > 1 ? page : undefined })}`;
  const activeCategory = filters.category ? getCategory(filters.category) : undefined;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{pl.catalogue.title}</h1>
        <p className="max-w-3xl text-muted-foreground">{pl.catalogue.lead}</p>
      </header>

      <nav aria-labelledby="catalogue-browse" className="space-y-3">
        <h2 id="catalogue-browse" className="text-lg font-semibold">
          {pl.catalogue.browseHeading}
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {CATEGORIES.map((category) => {
            const active = category.slug === activeCategory?.slug;
            return (
              <li key={category.slug}>
                <Link
                  href={`/projekty?category=${category.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`block h-full rounded-lg border p-3 text-sm transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active ? "border-primary bg-primary/10" : "border-border bg-card"
                  }`}
                >
                  <span className="block font-semibold">{category.name}</span>
                  <span className="text-muted-foreground">
                    {pl.catalogue.projectsIn(counts.categories.get(category.slug) ?? 0)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {activeCategory ? (
          <ul aria-label={activeCategory.name} className="flex flex-wrap gap-2">
            <li>
              <Link
                href={`/projekty?category=${activeCategory.slug}`}
                aria-current={!filters.subcategory ? "page" : undefined}
                className="inline-block rounded-full border border-border px-3 py-1 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
              >
                {pl.catalogue.allInCategory}
              </Link>
            </li>
            {activeCategory.subcategories.map((sub) => (
              <li key={sub.slug}>
                <Link
                  href={`/projekty?category=${activeCategory.slug}&subcategory=${sub.slug}`}
                  aria-current={filters.subcategory === sub.slug ? "page" : undefined}
                  className="inline-block rounded-full border border-border px-3 py-1 text-sm aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
                >
                  {sub.name} ({counts.subcategories.get(sub.slug) ?? 0})
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </nav>

      <form
        method="get"
        action="/projekty"
        aria-label={pl.catalogue.filtersLabel}
        className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="catalogue-q">{pl.catalogue.searchLabel}</Label>
          <Input
            id="catalogue-q"
            name="q"
            type="search"
            defaultValue={filters.q ?? ""}
            placeholder={pl.catalogue.searchPlaceholder}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-category">{pl.catalogue.categoryLabel}</Label>
          <Select id="catalogue-category" name="category" defaultValue={filters.category ?? ""}>
            <option value="">{pl.catalogue.any}</option>
            {CATEGORIES.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-subcategory">{pl.catalogue.subcategoryLabel}</Label>
          <Select
            id="catalogue-subcategory"
            name="subcategory"
            defaultValue={filters.subcategory ?? ""}
          >
            <option value="">{pl.catalogue.any}</option>
            {CATEGORIES.map((category) => (
              <optgroup key={category.slug} label={category.name}>
                {category.subcategories.map((sub) => (
                  <option key={sub.slug} value={sub.slug}>
                    {sub.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-audience">{pl.catalogue.audienceLabel}</Label>
          <Select id="catalogue-audience" name="audience" defaultValue={filters.audience ?? ""}>
            <option value="">{pl.catalogue.any}</option>
            {AUDIENCES.map((audience) => (
              <option key={audience.slug} value={audience.slug}>
                {audience.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-licence">{pl.catalogue.licenceLabel}</Label>
          <Select id="catalogue-licence" name="licence" defaultValue={filters.licence ?? ""}>
            <option value="">{pl.catalogue.any}</option>
            {LICENCE_FILTER_KEYS.map((key) => (
              <option key={key} value={key}>
                {LICENCE_FILTERS[key].label}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-mode">{pl.catalogue.modeLabel}</Label>
          <Select id="catalogue-mode" name="mode" defaultValue={filters.mode ?? ""}>
            <option value="">{pl.catalogue.any}</option>
            {HANDOVER_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {pl.modes[mode]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-readiness">{pl.catalogue.readinessLabel}</Label>
          <Select id="catalogue-readiness" name="readiness" defaultValue={filters.readiness ?? ""}>
            <option value="">{pl.catalogue.any}</option>
            {READINESS_LEVELS.map((level) => (
              <option key={level} value={level}>
                {pl.readiness[level]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="catalogue-source">{pl.catalogue.sourceLabel}</Label>
          <Select id="catalogue-source" name="source" defaultValue={filters.source ?? ""}>
            <option value="">{pl.catalogue.any}</option>
            {PROJECT_SOURCES.map((source) => (
              <option key={source} value={source}>
                {pl.catalogue.sources[source]}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit">{pl.catalogue.apply}</Button>
          {hasFilters ? (
            <Button asChild variant="ghost">
              <Link href="/projekty">{pl.catalogue.reset}</Link>
            </Button>
          ) : null}
        </div>
      </form>

      <section aria-labelledby="catalogue-results" className="space-y-4">
        <h2 id="catalogue-results" className="text-sm font-medium text-muted-foreground">
          {pl.catalogue.total(result.total)}
        </h2>
        {result.items.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-6">
            {pl.catalogue.empty}{" "}
            <Link href="/" className="font-medium underline">
              {pl.nav.home}
            </Link>
          </p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {result.items.map((project) => (
              <li key={project.id}>
                <ProjectSummaryCard project={project} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {pages > 1 ? (
        <nav
          aria-label={pl.catalogue.paginationLabel}
          className="flex items-center justify-between gap-4"
        >
          {result.page > 1 ? (
            <Button asChild variant="outline">
              <Link href={pageHref(result.page - 1)}>{pl.catalogue.previous}</Link>
            </Button>
          ) : (
            <span />
          )}
          <p className="text-sm text-muted-foreground">{pl.catalogue.pageOf(result.page, pages)}</p>
          {result.page < pages ? (
            <Button asChild variant="outline">
              <Link href={pageHref(result.page + 1)}>{pl.catalogue.next}</Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
