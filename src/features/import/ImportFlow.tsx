"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError, Input, Label } from "@/components/ui/input";
import { requestJson } from "@/features/api-client";
import { formatDate, parseRepoFullName } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import {
  ProjectForm,
  type ProjectFormResult,
  type ProjectFormValues,
} from "@/features/projects/ProjectForm";
import type {
  GeneratedProjectCard,
  GitHubRepoSummaryDto,
  ProjectDetail,
  RepoListResponse,
} from "@/server/api-types";

/** Runs `task` and reports how long it took in seconds (one decimal), for the "< 15 s" promise. */
async function timed<T>(task: () => Promise<T>): Promise<{ value: T; seconds: string }> {
  const started = performance.now();
  const value = await task();
  return { value, seconds: ((performance.now() - started) / 1000).toFixed(1) };
}

type ReposState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; repos: GitHubRepoSummaryDto[] };

export function ImportFlow() {
  const [repos, setRepos] = React.useState<ReposState>({ kind: "loading" });
  const [filter, setFilter] = React.useState("");
  const [manual, setManual] = React.useState("");
  const [manualError, setManualError] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState<string | null>(null);
  const [generateError, setGenerateError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<{ card: GeneratedProjectCard; seconds: string } | null>(
    null,
  );
  const draftHeadingRef = React.useRef<HTMLHeadingElement>(null);
  const filterId = React.useId();
  const manualId = React.useId();

  React.useEffect(() => {
    const controller = new AbortController();
    requestJson<RepoListResponse>("/api/repos", { signal: controller.signal })
      .then((response) => {
        setRepos(
          response.ok
            ? { kind: "ready", repos: response.data.repos }
            : { kind: "error", message: response.error },
        );
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function generate(repoFullName: string) {
    setGenerating(repoFullName);
    setGenerateError(null);
    const { value: response, seconds } = await timed(() =>
      requestJson<GeneratedProjectCard>("/api/projects/generate-card", { body: { repoFullName } }),
    );
    setGenerating(null);
    if (!response.ok) {
      setGenerateError(response.error);
      return;
    }
    setDraft({ card: response.data, seconds });
    requestAnimationFrame(() => draftHeadingRef.current?.focus());
  }

  function onManualSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const repoFullName = parseRepoFullName(manual);
    if (!repoFullName) {
      setManualError("Podaj poprawną nazwę repozytorium (właściciel/nazwa).");
      return;
    }
    setManualError(null);
    void generate(repoFullName);
  }

  if (draft) {
    return (
      <CardEditor
        card={draft.card}
        seconds={draft.seconds}
        headingRef={draftHeadingRef}
        onStartOver={() => setDraft(null)}
      />
    );
  }

  const visibleRepos =
    repos.kind === "ready"
      ? repos.repos.filter((repo) =>
          `${repo.fullName} ${repo.description ?? ""}`.toLowerCase().includes(filter.toLowerCase()),
        )
      : [];

  return (
    <section aria-labelledby="import-step1" className="space-y-6">
      <h2 id="import-step1" className="text-xl font-semibold">
        {pl.import.step1}
      </h2>

      <div aria-live="polite">
        {generating ? (
          <Alert variant="info" className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
            {pl.import.generating} ({generating})
          </Alert>
        ) : null}
        {generateError ? (
          <Alert variant="error" role="alert">
            {generateError}
          </Alert>
        ) : null}
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          {repos.kind === "loading" ? (
            <p className="text-sm text-muted-foreground">{pl.import.reposLoading}</p>
          ) : null}
          {repos.kind === "error" ? (
            <Alert variant="error">{`${pl.import.reposError} ${repos.message}`}</Alert>
          ) : null}
          {repos.kind === "ready" && repos.repos.length === 0 ? (
            <p className="text-sm text-muted-foreground">{pl.import.reposEmpty}</p>
          ) : null}
          {repos.kind === "ready" && repos.repos.length > 0 ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={filterId}>{pl.import.reposFilterLabel}</Label>
                <Input
                  id={filterId}
                  type="search"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                />
              </div>
              <ul className="max-h-[28rem] divide-y divide-border overflow-y-auto rounded-md border border-border">
                {visibleRepos.map((repo) => (
                  <li
                    key={repo.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{repo.fullName}</p>
                      {repo.description ? (
                        <p className="truncate text-sm text-muted-foreground">{repo.description}</p>
                      ) : null}
                      <p className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {repo.language ? <span>{repo.language}</span> : null}
                        <span>{pl.import.stars(repo.stargazersCount)}</span>
                        <span>{pl.import.updated(formatDate(repo.updatedAt))}</span>
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={generating !== null}
                      onClick={() => void generate(repo.fullName)}
                      aria-label={`${pl.import.generate}: ${repo.fullName}`}
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      {pl.import.generate}
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          <form
            onSubmit={onManualSubmit}
            className="space-y-1.5 border-t border-border pt-4"
            noValidate
          >
            <Label htmlFor={manualId}>{pl.import.manualLabel}</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id={manualId}
                value={manual}
                onChange={(event) => setManual(event.target.value)}
                placeholder={pl.import.manualPlaceholder}
                className="min-w-0 flex-1"
                aria-invalid={manualError ? true : undefined}
                aria-describedby={manualError ? `${manualId}-error` : undefined}
              />
              <Button type="submit" disabled={generating !== null}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {pl.import.generate}
              </Button>
            </div>
            {manualError ? <FieldError id={`${manualId}-error`}>{manualError}</FieldError> : null}
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

function CardEditor({
  card,
  seconds,
  headingRef,
  onStartOver,
}: {
  card: GeneratedProjectCard;
  seconds: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onStartOver: () => void;
}) {
  const router = useRouter();
  const headingId = React.useId();

  // Step 2 saves a draft; photos are added on the edit page before publishing.
  async function saveDraft(values: ProjectFormValues): Promise<ProjectFormResult> {
    const response = await requestJson<ProjectDetail>("/api/projects", {
      body: {
        ...values,
        repoFullName: card.repoFullName,
        repoUrl: card.repoUrl,
        published: false,
      },
    });
    if (!response.ok) return { ok: false, error: response.error, fields: response.fields };
    router.push(`/projekty/${response.data.slug}/edytuj?nowy=1`);
    return { ok: true };
  }

  return (
    <section aria-labelledby={headingId} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={headingId} ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
            {pl.import.step2}
          </h2>
          <p className="text-sm text-muted-foreground">
            {card.repoFullName} · <span role="status">{pl.import.generatedIn(seconds)}</span>
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onStartOver}>
          {pl.import.startOver}
        </Button>
      </div>

      <ProjectForm
        initial={{
          title: card.title,
          summary: card.summary,
          description: "",
          requirements: [],
          videoUrl: null,
          demoUrl: null,
          tags: card.tags,
          subcategories: card.subcategories,
          audiences: card.audiences,
          stack: card.stack,
          readiness: card.readiness,
          licence: card.suggestedLicence,
          mode: card.suggestedMode,
          whatWorks: card.whatWorks,
          whatMissing: card.whatMissing,
          linkedinText: card.linkedinText,
        }}
        repoLicence={card.repoLicence}
        submitLabel={pl.showcase.saveDraft}
        onSubmit={saveDraft}
      />
    </section>
  );
}
