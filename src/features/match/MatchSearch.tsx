"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, FieldHint, Label, Select, Textarea } from "@/components/ui/input";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";
import type { GitHubDiscoveryResponse, MatchFilters, MatchResponse } from "@/server/api-types";
import { AUDIENCES, CATEGORIES } from "@/server/taxonomy";
import { type DiscoveryState, MatchResults } from "./MatchResults";

type SearchState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; result: MatchResponse };

/** Live GitHub search, run automatically when the catalogue has fewer than this many matches. */
const DISCOVERY_BELOW = 3;

export function MatchSearch() {
  const [query, setQuery] = React.useState("");
  const [state, setState] = React.useState<SearchState>({ kind: "idle" });
  const [discovery, setDiscovery] = React.useState<DiscoveryState>({ kind: "idle" });
  const searchRun = React.useRef(0);
  const [filters, setFilters] = React.useState<MatchFilters>({});
  const resultsRef = React.useRef<HTMLHeadingElement>(null);
  const inputId = React.useId();
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  async function runSearch(text: string) {
    const run = ++searchRun.current;
    setState({ kind: "loading" });
    setDiscovery({ kind: "idle" });
    const response = await requestJson<MatchResponse>("/api/match", {
      body: { query: text, filters },
    });
    if (run !== searchRun.current) return;
    if (!response.ok) {
      setState({ kind: "error", message: response.fields.query ?? response.error });
      return;
    }
    setState({ kind: "done", result: response.data });
    requestAnimationFrame(() => resultsRef.current?.focus());

    if (response.data.matches.length >= DISCOVERY_BELOW) return;
    // Few or no matches in the catalogue: look on GitHub right away.
    setDiscovery({ kind: "loading" });
    const found = await requestJson<GitHubDiscoveryResponse>("/api/match/github", {
      body: { query: text },
    });
    if (run !== searchRun.current) return;
    setDiscovery(found.ok ? { kind: "done", result: found.data } : { kind: "failed" });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (text.length < 10) {
      setState({
        kind: "error",
        message: "Opisz swoją potrzebę nieco dokładniej (min. 10 znaków).",
      });
      return;
    }
    void runSearch(text);
  }

  function pickExample(example: string) {
    setQuery(example);
    void runSearch(example);
  }

  const loading = state.kind === "loading";
  const error = state.kind === "error" ? state.message : null;

  return (
    <section id="szukaj" aria-labelledby="match-title" className="scroll-mt-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle id="match-title" className="text-2xl">
            {pl.match.title}
          </CardTitle>
          <CardDescription className="text-base">{pl.match.lead}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-3" noValidate>
            <Label htmlFor={inputId}>{pl.match.queryLabel}</Label>
            <Textarea
              id={inputId}
              name="query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={pl.match.queryPlaceholder}
              maxLength={1000}
              rows={3}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
              className="text-base"
            />
            <FieldHint id={hintId}>{pl.match.queryHint}</FieldHint>
            {error ? <FieldError id={errorId}>{error}</FieldError> : null}
            <details className="rounded-md border border-border p-3" open={hasFilters(filters)}>
              <summary className="cursor-pointer text-sm font-medium">
                {pl.match.filtersToggle}
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`${inputId}-category`}>{pl.match.filterCategory}</Label>
                  <Select
                    id={`${inputId}-category`}
                    value={filters.category ?? ""}
                    onChange={(event) =>
                      setFilters({ ...filters, category: event.target.value || undefined })
                    }
                  >
                    <option value="">{pl.match.anyOption}</option>
                    {CATEGORIES.map((category) => (
                      <option key={category.slug} value={category.slug}>
                        {category.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${inputId}-audience`}>{pl.match.filterAudience}</Label>
                  <Select
                    id={`${inputId}-audience`}
                    value={filters.audience ?? ""}
                    onChange={(event) =>
                      setFilters({ ...filters, audience: event.target.value || undefined })
                    }
                  >
                    <option value="">{pl.match.anyOption}</option>
                    {AUDIENCES.map((audience) => (
                      <option key={audience.slug} value={audience.slug}>
                        {audience.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <label className="flex items-start gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={filters.licence === "komercyjnie"}
                    onChange={(event) =>
                      setFilters({
                        ...filters,
                        licence: event.target.checked ? "komercyjnie" : undefined,
                      })
                    }
                  />
                  {pl.match.filterCommercial}
                </label>
              </div>
            </details>
            <Button type="submit" size="lg" disabled={loading}>
              <Search className="h-4 w-4" aria-hidden="true" />
              {loading ? pl.match.submitting : pl.match.submit}
            </Button>
          </form>

          <div className="mt-5 space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{pl.match.examplesLabel}</p>
            <ul className="flex flex-col gap-2">
              {pl.match.examples.map((example) => (
                <li key={example}>
                  <button
                    type="button"
                    onClick={() => pickExample(example)}
                    disabled={loading}
                    className="w-full cursor-pointer rounded-md border border-border bg-secondary px-3 py-2 text-left text-sm text-secondary-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    „{example}”
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      <div aria-live="polite" aria-busy={loading}>
        {loading ? (
          <p className="text-sm text-muted-foreground">{pl.match.loadingAnnouncement}</p>
        ) : null}
        {state.kind === "done" ? (
          <MatchResults result={state.result} discovery={discovery} headingRef={resultsRef} />
        ) : null}
      </div>
    </section>
  );
}

function hasFilters(filters: MatchFilters): boolean {
  return Boolean(filters.category || filters.audience || filters.licence);
}
