"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { pl } from "@/features/i18n/pl";
import { emptyDraft, listNeeds, publishNeed, type PublicNeed } from "./needs";

const copy = pl.needs;
const date = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeZone: "Europe/Warsaw" });

export function NeedsBoard({ prefill }: { prefill: typeof emptyDraft }) {
  const [draft, setDraft] = useState(prefill);
  const [items, setItems] = useState<PublicNeed[]>([]);
  const [listStatus, setListStatus] = useState<string>(copy.loading);
  const [feedback, setFeedback] = useState("");
  const submitting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    listNeeds(controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) return;
        setItems((current) => [
          ...current,
          ...loaded.filter((need) => !current.some(({ id }) => id === need.id)),
        ]);
        setListStatus("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setListStatus(copy.loadError);
      });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setFeedback(copy.publishing);
    const { feedback, need } = await publishNeed(
      draft,
      new FormData(event.currentTarget).get("website"),
    );
    submitting.current = false;
    setFeedback(feedback);
    if (need) {
      setItems((current) => [need, ...current.filter(({ id }) => id !== need.id)]);
      setDraft(emptyDraft);
    }
  }

  return (
    <>
      <h1>{copy.boardTitle}</h1>
      <section aria-labelledby="needs-form-title">
        <h2 id="needs-form-title">{copy.formTitle}</h2>
        <form method="post" onSubmit={submit} noValidate>
          <fieldset disabled={feedback === copy.publishing}>
            {(["title", "description", "tags"] as const).map((field) => {
              const Control = field === "description" ? "textarea" : "input";
              return (
                <p key={field}>
                  <label htmlFor={`need-${field}`}>{copy[`${field}Label`]}</label>
                  <br />
                  <Control
                    id={`need-${field}`}
                    name={field}
                    required={field !== "tags"}
                    value={draft[field]}
                    onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
                  />
                </p>
              );
            })}
            <input name="website" hidden tabIndex={-1} autoComplete="off" />
            <Button type="submit">{copy.publish}</Button>
          </fieldset>
          <p role="status">{feedback}</p>
        </form>
      </section>
      <section aria-labelledby="needs-list-title">
        <h2 id="needs-list-title">{copy.listTitle}</h2>
        <p role="status">{listStatus || (items.length === 0 ? copy.empty : "")}</p>
        {items.length > 0 && (
          <ul role="list">
            {items.map((need) => (
              <li key={need.id}>
                <h3>{need.title}</h3>
                <p>{need.description}</p>
                {need.tags.length > 0 && <p>{need.tags.join(", ")}</p>}
                <time dateTime={need.createdAt}>{date.format(new Date(need.createdAt))}</time>
                <p>{copy.responseCount(need.responseCount)}</p>
                {need.responses.length > 0 && (
                  <ul role="list">
                    {need.responses.map((response) => (
                      <li key={response.id}>
                        <p>{response.author.name || response.author.githubLogin}</p>
                        <p>{response.message}</p>
                        {response.projectSlug && (
                          <Link href={`/projekty/${encodeURIComponent(response.projectSlug)}`}>
                            {response.projectTitle || copy.viewProject}
                          </Link>
                        )}
                        {response.repoUrl && <a href={response.repoUrl}>{copy.viewRepository}</a>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
