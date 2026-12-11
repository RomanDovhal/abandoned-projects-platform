"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, FieldHint, Input, Label, Textarea } from "@/components/ui/input";
import { splitCommaList, splitLines } from "@/features/format";
import { fieldA11y } from "@/features/forms/field-errors";
import { pl } from "@/features/i18n/pl";
import type { HandoverModeValue, ReadinessLevelValue } from "@/server/api-types";
import { MAX_AUDIENCES, MAX_PROJECT_SUBCATEGORIES } from "@/server/taxonomy";
import { DetailsSection, VideoSection } from "./ProjectFormSections";
import { TaxonomyPicker } from "./TaxonomyPicker";

export interface ProjectFormValues {
  title: string;
  summary: string;
  description: string;
  requirements: string[];
  videoUrl: string | null;
  demoUrl: string | null;
  tags: string[];
  subcategories: string[];
  audiences: string[];
  stack: string[];
  readiness: ReadinessLevelValue;
  licence: string;
  mode: HandoverModeValue;
  whatWorks: string[];
  whatMissing: string[];
  linkedinText: string;
}

export type ProjectFormResult =
  { ok: true } | { ok: false; error: string; fields: Record<string, string> };

/** The author's project card editor — used by the import wizard and the edit page. */
export function ProjectForm({
  initial,
  repoLicence,
  submitLabel,
  onSubmit,
  successMessage,
}: {
  initial: ProjectFormValues;
  /** Licence declared in the repository — shown read-only, it cannot be overridden here. */
  repoLicence?: string | null;
  submitLabel: string;
  onSubmit: (values: ProjectFormValues) => Promise<ProjectFormResult>;
  successMessage?: string;
}) {
  const [mode, setMode] = React.useState<HandoverModeValue>(initial.mode);
  const [subcategories, setSubcategories] = React.useState(initial.subcategories);
  const [audiences, setAudiences] = React.useState(initial.audiences);
  const [video, setVideo] = React.useState(initial.videoUrl ?? "");
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const formId = React.useId();
  const a11y = fieldA11y(formId, fields);
  const { id, invalid, describedBy, error: fieldMessage } = a11y;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setPending(true);
    setError(null);
    setSaved(false);
    setFields({});
    const result = await onSubmit({
      title: text("title"),
      summary: text("summary"),
      description: text("description").trim(),
      requirements: splitLines(text("requirements")),
      videoUrl: video.trim() || null,
      demoUrl: text("demoUrl").trim() || null,
      tags: splitCommaList(text("tags")).map((tag) => tag.toLowerCase()),
      subcategories,
      audiences,
      stack: splitCommaList(text("stack")),
      readiness: text("readiness") as ReadinessLevelValue,
      licence: repoLicence ?? text("licence"),
      mode,
      whatWorks: splitLines(text("whatWorks")),
      whatMissing: splitLines(text("whatMissing")),
      linkedinText: text("linkedinText"),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      setFields(result.fields);
      return;
    }
    setSaved(true);
  }

  const fieldError = (name: string) => {
    const message = fieldMessage(name);
    return message ? <FieldError id={`${id(name)}-error`}>{message}</FieldError> : null;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Card>
        <CardHeader>
          <CardTitle>{pl.showcase.descriptionHeading}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={id("title")}>{pl.import.fieldTitle}</Label>
            <Input
              id={id("title")}
              name="title"
              defaultValue={initial.title}
              required
              maxLength={120}
              aria-invalid={invalid("title")}
              aria-describedby={describedBy("title")}
            />
            {fieldError("title")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id("summary")}>{pl.import.fieldSummary}</Label>
            <Textarea
              id={id("summary")}
              name="summary"
              defaultValue={initial.summary}
              rows={3}
              required
              maxLength={1500}
              aria-invalid={invalid("summary")}
              aria-describedby={describedBy("summary")}
            />
            {fieldError("summary")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id("description")}>{pl.showcase.fieldDescription}</Label>
            <Textarea
              id={id("description")}
              name="description"
              defaultValue={initial.description}
              rows={7}
              maxLength={5000}
              aria-invalid={invalid("description")}
              aria-describedby={describedBy("description", true)}
            />
            <FieldHint id={`${id("description")}-hint`}>
              {pl.showcase.fieldDescriptionHint}
            </FieldHint>
            {fieldError("description")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={id("whatWorks")}>{pl.import.fieldWhatWorks}</Label>
              <Textarea
                id={id("whatWorks")}
                name="whatWorks"
                defaultValue={initial.whatWorks.join("\n")}
                rows={4}
                aria-invalid={invalid("whatWorks")}
                aria-describedby={describedBy("whatWorks")}
              />
              {fieldError("whatWorks")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={id("whatMissing")}>{pl.import.fieldWhatMissing}</Label>
              <Textarea
                id={id("whatMissing")}
                name="whatMissing"
                defaultValue={initial.whatMissing.join("\n")}
                rows={4}
                aria-invalid={invalid("whatMissing")}
                aria-describedby={describedBy("whatMissing")}
              />
              {fieldError("whatMissing")}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id("requirements")}>{pl.showcase.fieldRequirements}</Label>
            <Textarea
              id={id("requirements")}
              name="requirements"
              defaultValue={initial.requirements.join("\n")}
              rows={3}
              aria-invalid={invalid("requirements")}
              aria-describedby={describedBy("requirements", true)}
            />
            <FieldHint id={`${id("requirements")}-hint`}>
              {pl.showcase.fieldRequirementsHint}
            </FieldHint>
            {fieldError("requirements")}
          </div>
        </CardContent>
      </Card>

      <VideoSection
        a11y={a11y}
        fieldError={fieldError}
        video={video}
        onVideoChange={setVideo}
        demoUrl={initial.demoUrl}
      />

      <Card>
        <CardHeader>
          <CardTitle>{pl.projectCard.categories}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{pl.import.taxonomyHint}</p>
          <TaxonomyPicker
            subcategories={subcategories}
            audiences={audiences}
            onSubcategoriesChange={setSubcategories}
            onAudiencesChange={setAudiences}
            maxSubcategories={MAX_PROJECT_SUBCATEGORIES}
            maxAudiences={MAX_AUDIENCES}
            subcategoriesError={fieldError("subcategories")}
            audiencesError={fieldError("audiences")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={id("tags")}>{pl.import.fieldTags}</Label>
              <Input
                id={id("tags")}
                name="tags"
                defaultValue={initial.tags.join(", ")}
                aria-invalid={invalid("tags")}
              />
              {fieldError("tags")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={id("stack")}>{pl.import.fieldStack}</Label>
              <Input
                id={id("stack")}
                name="stack"
                defaultValue={initial.stack.join(", ")}
                aria-invalid={invalid("stack")}
                aria-describedby={describedBy("stack")}
              />
              {fieldError("stack")}
            </div>
          </div>
        </CardContent>
      </Card>

      <DetailsSection
        a11y={a11y}
        fieldError={fieldError}
        readiness={initial.readiness}
        licence={initial.licence}
        repoLicence={repoLicence}
        mode={mode}
        onModeChange={setMode}
      />

      <Card>
        <CardHeader>
          <CardTitle>{pl.projectCard.linkedinHeading}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <Label htmlFor={id("linkedinText")}>{pl.import.fieldLinkedin}</Label>
          <Textarea
            id={id("linkedinText")}
            name="linkedinText"
            defaultValue={initial.linkedinText}
            rows={5}
            maxLength={2000}
            aria-invalid={invalid("linkedinText")}
            aria-describedby={describedBy("linkedinText")}
          />
          {fieldError("linkedinText")}
        </CardContent>
      </Card>

      {error ? (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      ) : null}
      {saved && successMessage ? (
        <Alert variant="success" role="status">
          {successMessage}
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending}>
        <Save className="h-4 w-4" aria-hidden="true" />
        {pending ? pl.showcase.saving : submitLabel}
      </Button>
    </form>
  );
}
