"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquarePlus, Send, Sparkles } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldHint, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/components/ui/utils";
import { requestJson } from "@/features/api-client";
import { buildQuery } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import { CoverImage } from "@/features/projects/CoverImage";
import {
  LicenceBadge,
  ReadinessBadge,
  SourceBadge,
  sourceCardClass,
} from "@/features/projects/ProjectBadges";
import type { ChatCriteria, ChatPick, ChatResponse } from "@/server/api-types";
import { audienceName, CATEGORIES } from "@/server/taxonomy";

interface UiMessage {
  role: "user" | "assistant";
  content: string;
  picks?: ChatPick[];
  criteria?: ChatCriteria | null;
  suggestions?: string[];
  offerNeed?: boolean;
  foundOnGitHub?: boolean;
  /** UI-only message (the greeting) — never sent to the API. */
  local?: boolean;
}

const STORAGE_KEY = "abandoned-projects-assistant-v1";
/** Same cap as the API (`chatRequestSchema`). */
const MAX_MESSAGES = 24;

const greeting: UiMessage = {
  role: "assistant",
  content: pl.assistant.greeting,
  suggestions: [...pl.assistant.starters],
  local: true,
};

function loadConversation(): UiMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as UiMessage[]) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [greeting];
  } catch {
    return [greeting];
  }
}

const subscribeNoop = () => () => {};

/** Renders the chat only in the browser, so the saved conversation is restored without a flash. */
export function AssistantChat() {
  const isClient = React.useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  return isClient ? (
    <Chat key="client" initial={loadConversation()} persist />
  ) : (
    <Chat key="server" initial={[greeting]} persist={false} />
  );
}

function Chat({ initial, persist }: { initial: UiMessage[]; persist: boolean }) {
  const [messages, setMessages] = React.useState<UiMessage[]>(initial);
  const [draft, setDraft] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const logRef = React.useRef<HTMLOListElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const honeypotRef = React.useRef<HTMLInputElement>(null);
  const inputId = React.useId();

  React.useEffect(() => {
    try {
      // The pre-hydration instance must not overwrite the saved conversation.
      if (persist) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Storage full or disabled — the chat still works for this page view.
    }
    logRef.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, pending, persist]);

  // The greeting is UI-only; the API gets the real conversation.
  const history = messages.filter((message) => !message.local && message.content);
  const tooLong = history.length >= MAX_MESSAGES - 1;

  async function send(text: string, base: UiMessage[] = messages) {
    const content = text.trim();
    if (!content || pending || tooLong) return;
    const next: UiMessage[] = [...base, { role: "user", content }];
    setMessages(next);
    setDraft("");
    setError(null);
    setPending(true);
    const response = await requestJson<ChatResponse>("/api/chat", {
      body: {
        messages: next
          .filter((message) => !message.local && message.content.trim())
          .slice(-MAX_MESSAGES)
          .map(({ role, content: body }) => ({ role, content: body.slice(0, 2000) })),
        website: honeypotRef.current?.value ?? "",
      },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    const data = response.data;
    setMessages([
      ...next,
      {
        role: "assistant",
        content: data.reply,
        picks: data.picks,
        criteria: data.criteria,
        suggestions: data.suggestions,
        offerNeed: data.offerNeed,
        foundOnGitHub: data.foundOnGitHub,
      },
    ]);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function retry() {
    const lastUser = [...messages].reverse().find((message) => message.role === "user");
    if (!lastUser) return;
    void send(lastUser.content, messages.slice(0, messages.lastIndexOf(lastUser)));
  }

  function reset() {
    setMessages([greeting]);
    setError(null);
    setDraft("");
    inputRef.current?.focus();
  }

  const last = messages[messages.length - 1];

  return (
    <div className="space-y-4">
      <ol
        ref={logRef}
        role="log"
        aria-label={pl.assistant.logLabel}
        aria-live="polite"
        aria-busy={pending}
        className="space-y-4"
      >
        {messages.map((message, index) => (
          <li
            key={index}
            className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}
          >
            <MessageBubble message={message} />
          </li>
        ))}
        {pending ? (
          <li className="flex justify-start">
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
            >
              <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
              {pl.assistant.thinking}
            </p>
          </li>
        ) : null}
      </ol>

      {error ? (
        <Alert variant="error" role="alert" className="flex flex-wrap items-center gap-3">
          <span>{error}</span>
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            {pl.assistant.retry}
          </Button>
        </Alert>
      ) : null}

      {!pending && last?.role === "assistant" && last.suggestions?.length ? (
        <div
          role="group"
          aria-label={pl.assistant.suggestionsLabel}
          className="flex flex-wrap gap-2"
        >
          {last.suggestions.map((suggestion) => (
            <Button
              key={suggestion}
              type="button"
              size="sm"
              variant="outline"
              disabled={tooLong}
              onClick={() => void send(suggestion)}
            >
              {suggestion}
            </Button>
          ))}
        </div>
      ) : null}

      {tooLong ? <Alert variant="info">{pl.assistant.tooLong}</Alert> : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
        className="space-y-2 rounded-lg border border-border bg-card p-3"
      >
        <Label htmlFor={inputId}>{pl.assistant.inputLabel}</Label>
        <Textarea
          ref={inputRef}
          id={inputId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void send(draft);
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder={pl.assistant.placeholder}
          disabled={tooLong}
          aria-describedby={`${inputId}-hint`}
        />
        {/* Honeypot: hidden from people, bots fill it in. */}
        <input
          ref={honeypotRef}
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FieldHint id={`${inputId}-hint`}>{pl.assistant.inputHint}</FieldHint>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={reset} disabled={pending}>
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              {pl.assistant.newChat}
            </Button>
            <Button type="submit" disabled={pending || !draft.trim() || tooLong}>
              <Send className="h-4 w-4" aria-hidden="true" />
              {pl.assistant.send}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function MessageBubble({ message }: { message: UiMessage }) {
  if (message.role === "user") {
    return (
      <div className="max-w-[85%] rounded-lg bg-primary px-4 py-3 text-primary-foreground">
        <span className="sr-only">{pl.assistant.you}: </span>
        <p className="whitespace-pre-line">{message.content}</p>
      </div>
    );
  }
  return (
    <div className="w-full max-w-[95%] space-y-3 rounded-lg border border-border bg-card px-4 py-3">
      <span className="sr-only">{pl.assistant.bot}: </span>
      <p className="whitespace-pre-line">{message.content}</p>
      {message.criteria ? <CriteriaLine criteria={message.criteria} /> : null}
      {message.picks?.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {message.picks.map((pick) => (
            <li key={pick.project.id}>
              <PickCard pick={pick} />
            </li>
          ))}
        </ul>
      ) : null}
      {message.foundOnGitHub ? (
        <p className="text-xs text-muted-foreground">{pl.assistant.foundOnGithub}</p>
      ) : null}
      {message.offerNeed && message.criteria ? (
        <Button asChild size="sm">
          <Link
            href={`/potrzeby${buildQuery({
              tytul: message.criteria.query.slice(0, 120),
              opis: message.criteria.query,
            })}#nowa-potrzeba`}
          >
            {pl.assistant.publishNeed}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

function CriteriaLine({ criteria }: { criteria: ChatCriteria }) {
  const parts = [
    criteria.category
      ? (CATEGORIES.find((category) => category.slug === criteria.category)?.name ?? null)
      : null,
    criteria.audience ? audienceName(criteria.audience) : null,
    criteria.commercial ? pl.assistant.forCompany : null,
    criteria.readiness ? pl.assistant.readinessMin[criteria.readiness] : null,
  ].filter((part): part is string => Boolean(part));
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <span>{pl.assistant.searchedFor}</span>
      <Badge variant="outline">{criteria.query}</Badge>
      {parts.map((part) => (
        <Badge key={part} variant="outline">
          {part}
        </Badge>
      ))}
    </p>
  );
}

function PickCard({ pick }: { pick: ChatPick }) {
  const { project } = pick;
  return (
    <article
      className={cn(
        "flex h-full flex-col gap-2 overflow-hidden rounded-md border p-3",
        sourceCardClass(project.source),
      )}
    >
      <CoverImage
        cover={project.cover}
        alt=""
        label={project.repoFullName}
        className={cn(
          "aspect-[2/1] w-full rounded border border-border bg-secondary object-cover",
          project.source === "GITHUB" && "opacity-90 saturate-50",
        )}
      />
      <div className="flex flex-wrap gap-1.5">
        <SourceBadge source={project.source} />
        <ReadinessBadge readiness={project.readiness} />
        <LicenceBadge licence={project.licence} />
      </div>
      <h3 className="font-semibold leading-snug">
        <Link href={`/projekty/${project.slug}`} className="underline-offset-4 hover:underline">
          {project.title}
        </Link>
      </h3>
      <p className="text-sm">{pick.reason}</p>
      <Button asChild size="sm" variant="outline" className="mt-auto self-start">
        <Link href={`/projekty/${project.slug}`}>
          {pl.assistant.openProject}
          <span className="sr-only">: {project.title}</span>
        </Link>
      </Button>
    </article>
  );
}
