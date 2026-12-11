"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { pl } from "@/features/i18n/pl";
import { filterRepos, generateProjectCard, listMyRepos } from "@/features/project-import/api";
import { DraftEditor, DraftPreview } from "./draft-preview";

const copy = pl.projectImport;

type Props = { signedIn: boolean; signInAction: () => Promise<void> };
type RepoResult = Awaited<ReturnType<typeof listMyRepos>>;
type CardResult = Awaited<ReturnType<typeof generateProjectCard>>;

export function RepositoryPicker({ signedIn, signInAction }: Props) {
  const [load, setLoad] = useState<{ repos: RepoResult; signal: AbortSignal }>();
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [card, setCard] = useState<{ status: "pending" } | CardResult>();
  const [editing, setEditing] = useState(false);
  const generating = card?.status === "pending";
  const draft = card?.status === "success" ? card.data : undefined;

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    void listMyRepos(controller.signal).then((result) => {
      if (!controller.signal.aborted) setLoad({ repos: result, signal: controller.signal });
    });
    return () => controller.abort();
  }, [attempt, signedIn]);

  function retryRepos() {
    setLoad(undefined);
    setAttempt((previous) => previous + 1);
  }

  const filter = (event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value);
  function select(event: ChangeEvent<HTMLSelectElement>) {
    setSelected(event.target.value);
    setCard(undefined);
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!load || !visibleSelection || generating) return;
    setCard({ status: "pending" });
    const result = await generateProjectCard(visibleSelection, load.signal);
    if (!load.signal.aborted) setCard(result);
  }

  const repos = load?.repos;
  if (!signedIn || repos?.status === "unauthorized" || card?.status === "unauthorized") {
    return (
      <form action={signInAction}>
        {signedIn && <p role="alert">{copy.signInAgain}</p>}
        <Button type="submit">{pl.nav.signInGithub}</Button>
      </form>
    );
  }
  if (!repos) return <p role="status">{copy.loadingRepos}</p>;
  if (repos.status === "error") {
    return (
      <>
        <p role="alert">{copy.repoError}</p>
        <Button onClick={retryRepos}>{copy.retry}</Button>
      </>
    );
  }
  if (!repos.data.repos.length) return <p role="status">{copy.noRepos}</p>;
  if (editing && draft) return <DraftEditor draft={draft} onBack={() => setEditing(false)} />;

  const matches = filterRepos(repos.data.repos, query);
  const visibleSelection = matches.some((repo) => repo.fullName === selected) ? selected : "";
  const failed = card?.status === "error";
  return (
    <>
      <form onSubmit={generate}>
        <label>
          {copy.filter}
          <input type="search" disabled={generating} value={query} onChange={filter} />
        </label>
        <label>
          {copy.repoLabel}
          <select
            value={visibleSelection}
            required
            disabled={generating || !matches.length}
            onChange={select}
          >
            <option value="">{copy.chooseRepo}</option>
            {matches.map((repo) => (
              <option key={repo.id} value={repo.fullName}>
                {repo.fullName}
              </option>
            ))}
          </select>
        </label>
        {!matches.length && <p role="status">{copy.noMatches}</p>}
        <Button type="submit" disabled={!visibleSelection || generating}>
          {failed ? copy.retry : copy.generate}
        </Button>
      </form>
      <p role="status">{generating ? copy.generating : ""}</p>
      {failed && <p role="alert">{copy.cardError}</p>}
      {draft && <DraftPreview draft={draft} onEdit={() => setEditing(true)} />}
    </>
  );
}
