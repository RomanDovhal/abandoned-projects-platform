"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";
import type { ProjectDetail } from "@/server/api-types";
import { ProjectForm, type ProjectFormResult, type ProjectFormValues } from "./ProjectForm";

/** Edit form for an existing project — sends only the card fields via PATCH. */
export function EditProjectForm({ project }: { project: ProjectDetail }) {
  const router = useRouter();

  async function save(values: ProjectFormValues): Promise<ProjectFormResult> {
    const response = await requestJson<ProjectDetail>(
      `/api/projects/${encodeURIComponent(project.slug)}`,
      { method: "PATCH", body: values },
    );
    if (!response.ok) return { ok: false, error: response.error, fields: response.fields };
    router.refresh();
    return { ok: true };
  }

  return (
    <ProjectForm
      initial={{
        title: project.title,
        summary: project.summary,
        description: project.description,
        requirements: project.requirements,
        videoUrl: project.videoUrl,
        demoUrl: project.demoUrl,
        tags: project.tags,
        subcategories: project.subcategories,
        audiences: project.audiences,
        stack: project.stack,
        readiness: project.readiness,
        licence: project.licence,
        mode: project.mode,
        whatWorks: project.whatWorks,
        whatMissing: project.whatMissing,
        linkedinText: project.linkedinText,
      }}
      submitLabel={pl.showcase.save}
      successMessage={pl.showcase.saved}
      onSubmit={save}
    />
  );
}

/** Publish / hide toggle. */
export function PublishToggle({ slug, published }: { slug: string; published: boolean }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);

  async function toggle() {
    setPending(true);
    setMessage(null);
    const response = await requestJson<ProjectDetail>(`/api/projects/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      body: { published: !published },
    });
    setPending(false);
    if (!response.ok) {
      setMessage({ ok: false, text: response.error });
      return;
    }
    setMessage({
      ok: true,
      text: response.data.published ? pl.showcase.publishedNow : pl.showcase.hiddenNow,
    });
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">{published ? pl.showcase.publishedState : pl.showcase.draftState}</p>
      <Button
        type="button"
        onClick={toggle}
        disabled={pending}
        variant={published ? "outline" : "default"}
        size="lg"
      >
        {published ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
        {published ? pl.showcase.unpublish : pl.showcase.publish}
      </Button>
      <div aria-live="polite">
        {message ? <Alert variant={message.ok ? "success" : "error"}>{message.text}</Alert> : null}
      </div>
    </div>
  );
}
