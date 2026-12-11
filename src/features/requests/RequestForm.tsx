"use client";

import * as React from "react";
import { Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, Input, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/components/ui/utils";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";
import type { CreateRequestResponse, HandoverModeValue } from "@/server/api-types";

const ACTIONS: HandoverModeValue[] = ["USE", "CO_DEVELOP", "TAKE_OVER"];

interface RequestFormProps {
  projectId: string;
  projectMode: HandoverModeValue;
}

export function RequestForm({ projectId, projectMode }: RequestFormProps) {
  const [action, setAction] = React.useState<HandoverModeValue>(projectMode);
  const [fields, setFields] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [sent, setSent] = React.useState<CreateRequestResponse | null>(null);
  const successRef = React.useRef<HTMLDivElement>(null);
  const formId = React.useId();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    setFields({});
    const response = await requestJson<CreateRequestResponse>("/api/requests", {
      body: {
        projectId,
        action,
        requesterName: String(form.get("requesterName") ?? ""),
        requesterEmail: String(form.get("requesterEmail") ?? ""),
        message: String(form.get("message") ?? ""),
        consent: form.get("consent") === "on",
        website: String(form.get("website") ?? ""),
      },
    });
    setPending(false);
    if (!response.ok) {
      setError(response.error);
      setFields(response.fields);
      return;
    }
    setSent(response.data);
    requestAnimationFrame(() => successRef.current?.focus());
  }

  if (sent) {
    return (
      <Alert variant="success" className="space-y-3 p-5" role="status">
        <div ref={successRef} tabIndex={-1} className="space-y-1">
          <p className="text-base font-semibold">{pl.requestForm.success}</p>
          <p>
            {sent.emailNotificationSent ? pl.requestForm.successEmail : pl.requestForm.successInbox}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setSent(null)}>
          {pl.requestForm.another}
        </Button>
      </Alert>
    );
  }

  const fieldId = (name: string) => `${formId}-${name}`;
  const describedBy = (name: string, hint = false) =>
    [hint ? `${fieldId(name)}-hint` : null, fields[name] ? `${fieldId(name)}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">{pl.requestForm.actionLabel}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ACTIONS.map((value) => {
            const checked = action === value;
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-md border px-3 py-2.5 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring",
                  checked
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <input
                    type="radio"
                    name="action"
                    value={value}
                    checked={checked}
                    onChange={() => setAction(value)}
                    className="h-4 w-4"
                  />
                  {pl.requestActions[value]}
                </span>
                {value === projectMode ? (
                  <span className="text-xs opacity-90">{pl.requestForm.recommended}</span>
                ) : null}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("requesterName")}>
            {pl.requestForm.nameLabel}{" "}
            <span className="text-muted-foreground">{pl.common.required}</span>
          </Label>
          <Input
            id={fieldId("requesterName")}
            name="requesterName"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            aria-invalid={fields.requesterName ? true : undefined}
            aria-describedby={describedBy("requesterName")}
          />
          {fields.requesterName ? (
            <FieldError id={`${fieldId("requesterName")}-error`}>{fields.requesterName}</FieldError>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={fieldId("requesterEmail")}>
            {pl.requestForm.emailLabel}{" "}
            <span className="text-muted-foreground">{pl.common.required}</span>
          </Label>
          <Input
            id={fieldId("requesterEmail")}
            name="requesterEmail"
            type="email"
            autoComplete="email"
            required
            aria-invalid={fields.requesterEmail ? true : undefined}
            aria-describedby={describedBy("requesterEmail", true)}
          />
          <FieldHint id={`${fieldId("requesterEmail")}-hint`}>{pl.requestForm.emailHint}</FieldHint>
          {fields.requesterEmail ? (
            <FieldError id={`${fieldId("requesterEmail")}-error`}>
              {fields.requesterEmail}
            </FieldError>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={fieldId("message")}>
          {pl.requestForm.messageLabel}{" "}
          <span className="text-muted-foreground">{pl.common.required}</span>
        </Label>
        <Textarea
          id={fieldId("message")}
          name="message"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          placeholder={pl.requestForm.messagePlaceholder}
          aria-invalid={fields.message ? true : undefined}
          aria-describedby={describedBy("message")}
        />
        {fields.message ? (
          <FieldError id={`${fieldId("message")}-error`}>{fields.message}</FieldError>
        ) : null}
      </div>

      {/* Honeypot: hidden from people and assistive tech, bots tend to fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={fieldId("website")}>{pl.requestForm.honeypotLabel}</label>
        <input
          id={fieldId("website")}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-start gap-2">
          <input
            id={fieldId("consent")}
            name="consent"
            type="checkbox"
            required
            className="mt-1 h-4 w-4"
            aria-invalid={fields.consent ? true : undefined}
            aria-describedby={describedBy("consent")}
          />
          <Label htmlFor={fieldId("consent")} className="font-normal">
            {pl.requestForm.consentLabel}
          </Label>
        </div>
        {fields.consent ? (
          <FieldError id={`${fieldId("consent")}-error`}>{fields.consent}</FieldError>
        ) : null}
      </div>

      {error && Object.keys(fields).length === 0 ? (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending}>
        <Send className="h-4 w-4" aria-hidden="true" />
        {pending
          ? pl.requestForm.submitting
          : `${pl.requestForm.submit}: ${pl.requestActions[action]}`}
      </Button>
    </form>
  );
}
