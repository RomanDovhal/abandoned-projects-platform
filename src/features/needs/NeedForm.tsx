"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Megaphone } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, Input, Label, Select, Textarea } from "@/components/ui/input";
import { requestJson } from "@/features/api-client";
import { splitCommaList } from "@/features/format";
import { pl } from "@/features/i18n/pl";
import type { PublicNeed } from "@/server/api-types";
import { AUDIENCES, CATEGORIES, isAudienceSlug, isSubcategorySlug } from "@/server/taxonomy";

interface NeedFormProps {
  initialTitle?: string;
  initialDescription?: string;
  initialSubcategory?: string;
  initialAudience?: string;
}

export function NeedForm({
  initialTitle = "",
  initialDescription = "",
  initialSubcategory = "",
  initialAudience = "",
}: NeedFormProps) {
  const router = useRouter();
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [published, setPublished] = React.useState(false);
  const [formKey, setFormKey] = React.useState(0);
  const formId = React.useId();
  const prefilled = Boolean(initialTitle || initialDescription);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    setFields({});
    const subcategory = String(form.get("subcategory") ?? "");
    const audience = String(form.get("audience") ?? "");
    const response = await requestJson<PublicNeed>("/api/needs", {
      body: {
        subcategories: subcategory ? [subcategory] : undefined,
        audiences: audience ? [audience] : undefined,
        title: String(form.get("title") ?? ""),
        description: String(form.get("description") ?? ""),
        tags: splitCommaList(String(form.get("tags") ?? "")).slice(0, 6),
        contactEmail: String(form.get("contactEmail") ?? ""),
        website: String(form.get("website") ?? ""),
      },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.error);
      setFields(response.fields);
      return;
    }
    setPublished(true);
    setFormKey((key) => key + 1);
    router.replace("/potrzeby?dodano=1#otwarte-potrzeby", { scroll: false });
    router.refresh();
  }

  const id = (name: string) => `${formId}-${name}`;

  return (
    <form key={formKey} onSubmit={onSubmit} className="space-y-4" noValidate>
      {prefilled && !published ? <Alert variant="info">{pl.needs.prefilledNotice}</Alert> : null}
      {published ? (
        <Alert variant="success" role="status">
          {pl.needs.published}
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor={id("title")}>
          {pl.needs.titleLabel} <span className="text-muted-foreground">{pl.common.required}</span>
        </Label>
        <Input
          id={id("title")}
          name="title"
          required
          minLength={5}
          maxLength={140}
          defaultValue={published ? "" : initialTitle}
          aria-invalid={fields.title ? true : undefined}
          aria-describedby={fields.title ? `${id("title")}-error` : undefined}
        />
        {fields.title ? <FieldError id={`${id("title")}-error`}>{fields.title}</FieldError> : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={id("description")}>
          {pl.needs.descriptionLabel}{" "}
          <span className="text-muted-foreground">{pl.common.required}</span>
        </Label>
        <Textarea
          id={id("description")}
          name="description"
          required
          minLength={15}
          maxLength={2000}
          rows={4}
          defaultValue={published ? "" : initialDescription}
          aria-invalid={fields.description ? true : undefined}
          aria-describedby={fields.description ? `${id("description")}-error` : undefined}
        />
        {fields.description ? (
          <FieldError id={`${id("description")}-error`}>{fields.description}</FieldError>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={id("subcategory")}>{pl.needs.categoryLabel}</Label>
          <Select
            id={id("subcategory")}
            name="subcategory"
            defaultValue={
              !published && isSubcategorySlug(initialSubcategory) ? initialSubcategory : ""
            }
            aria-describedby={`${id("subcategory")}-hint`}
          >
            <option value="">{pl.needs.chooseOption}</option>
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
          <FieldHint id={`${id("subcategory")}-hint`}>{pl.needs.categoryHint}</FieldHint>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id("audience")}>{pl.needs.audienceLabel}</Label>
          <Select
            id={id("audience")}
            name="audience"
            defaultValue={!published && isAudienceSlug(initialAudience) ? initialAudience : ""}
          >
            <option value="">{pl.needs.chooseOption}</option>
            {AUDIENCES.map((audience) => (
              <option key={audience.slug} value={audience.slug}>
                {audience.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={id("tags")}>{pl.needs.tagsLabel}</Label>
          <Input id={id("tags")} name="tags" aria-describedby={`${id("tags")}-hint`} />
          <FieldHint id={`${id("tags")}-hint`}>{pl.needs.tagsHint}</FieldHint>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id("contactEmail")}>{pl.needs.contactLabel}</Label>
          <Input
            id={id("contactEmail")}
            name="contactEmail"
            type="email"
            autoComplete="email"
            aria-invalid={fields.contactEmail ? true : undefined}
            aria-describedby={`${id("contactEmail")}-hint${fields.contactEmail ? ` ${id("contactEmail")}-error` : ""}`}
          />
          <FieldHint id={`${id("contactEmail")}-hint`}>{pl.needs.contactHint}</FieldHint>
          {fields.contactEmail ? (
            <FieldError id={`${id("contactEmail")}-error`}>{fields.contactEmail}</FieldError>
          ) : null}
        </div>
      </div>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id("website")}>{pl.needs.honeypotLabel}</label>
        <input id={id("website")} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {error && Object.keys(fields).length === 0 ? (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      ) : null}

      <Button type="submit" disabled={pending}>
        <Megaphone className="h-4 w-4" aria-hidden="true" />
        {pending ? pl.needs.submitting : pl.needs.submit}
      </Button>
    </form>
  );
}
