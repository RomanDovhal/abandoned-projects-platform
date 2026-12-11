"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Lightbulb } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";
import type { PublicNeedResponse } from "@/server/api-types";

interface NeedResponseFormProps {
  needId: string;
  projects: { id: string; title: string }[];
}

export function NeedResponseForm({ needId, projects }: NeedResponseFormProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const formId = React.useId();
  const firstFieldRef = React.useRef<HTMLSelectElement & HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) firstFieldRef.current?.focus();
  }, [open]);

  if (done) {
    return (
      <Alert variant="success" role="status">
        {pl.needs.respondSuccess}
      </Alert>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Lightbulb className="h-4 w-4" aria-hidden="true" />
        {pl.needs.respondButton}
      </Button>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const projectId = String(form.get("projectId") ?? "");
    const repoUrl = String(form.get("repoUrl") ?? "").trim();
    setPending(true);
    setError(null);
    setFields({});
    const response = await requestJson<PublicNeedResponse>(`/api/needs/${needId}/responses`, {
      body: {
        ...(projectId ? { projectId } : {}),
        ...(repoUrl ? { repoUrl } : {}),
        message: String(form.get("message") ?? ""),
      },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.error);
      setFields(response.fields);
      return;
    }
    setDone(true);
    router.refresh();
  }

  const id = (name: string) => `${formId}-${name}`;

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
      className="space-y-3 rounded-md border border-border bg-secondary p-4"
      noValidate
    >
      <h4 className="font-semibold">{pl.needs.respondTitle}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {projects.length > 0 ? (
          <div className="space-y-1.5">
            <Label htmlFor={id("projectId")}>{pl.needs.respondProjectLabel}</Label>
            <Select id={id("projectId")} name="projectId" defaultValue="" ref={firstFieldRef}>
              <option value="">{pl.needs.respondNoProject}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor={id("repoUrl")}>{pl.needs.respondRepoLabel}</Label>
          <Input
            id={id("repoUrl")}
            name="repoUrl"
            type="url"
            placeholder="https://github.com/…"
            ref={projects.length > 0 ? undefined : firstFieldRef}
            aria-invalid={fields.repoUrl ? true : undefined}
          />
          {fields.repoUrl ? <FieldError>{fields.repoUrl}</FieldError> : null}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("message")}>{pl.needs.respondMessageLabel}</Label>
        <Textarea
          id={id("message")}
          name="message"
          required
          minLength={10}
          maxLength={1000}
          rows={3}
          aria-invalid={fields.message ? true : undefined}
        />
        {fields.message ? <FieldError>{fields.message}</FieldError> : null}
      </div>
      {fields.projectId ? <FieldError role="alert">{fields.projectId}</FieldError> : null}
      {error && Object.keys(fields).length === 0 ? (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? pl.needs.respondSubmitting : pl.needs.respondSubmit}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          {pl.needs.cancel}
        </Button>
      </div>
    </form>
  );
}
