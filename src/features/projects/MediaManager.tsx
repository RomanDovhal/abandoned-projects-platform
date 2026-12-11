"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, Input, Label } from "@/components/ui/input";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";
import type { ProjectMediaItem, ProjectMediaList } from "@/server/api-types";
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_MEDIA_BYTES,
  MAX_MEDIA_PER_PROJECT,
  MEDIA_MAX_DIMENSION,
} from "@/server/showcase";

/** Downscales large photos in the browser (JPEG, white background) so uploads stay small. */
async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MEDIA_MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const accepted = (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type);
  if (scale === 1 && accepted && file.size <= MAX_MEDIA_BYTES * 0.8) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("encode"))),
      "image/jpeg",
      0.85,
    ),
  );
}

export function MediaManager({ slug, initial }: { slug: string; initial: ProjectMediaItem[] }) {
  const router = useRouter();
  const [items, setItems] = React.useState(initial);
  const [alt, setAlt] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [altError, setAltError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const formId = React.useId();
  const full = items.length >= MAX_MEDIA_PER_PROJECT;
  const base = `/api/projects/${encodeURIComponent(slug)}/media`;

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setAltError(null);
    setStatus(null);
    if (!file) {
      setError(pl.showcase.fileLabel);
      return;
    }
    if (alt.trim().length < 3) {
      setAltError(pl.showcase.altLabel);
      return;
    }
    setBusy(true);
    try {
      const blob = await prepareImage(file);
      const body = new FormData();
      body.set("file", blob, file.name.replace(/\.[^.]+$/, "") + (blob === file ? "" : ".jpg"));
      body.set("alt", alt.trim());
      const response = await fetch(base, { method: "POST", body });
      const data = (await response.json().catch(() => ({}))) as Partial<ProjectMediaItem> & {
        error?: string;
        details?: { fields?: Record<string, string> };
      };
      if (!response.ok) {
        if (data.details?.fields?.alt) setAltError(data.details.fields.alt);
        else setError(data.error ?? pl.errors.generic);
        return;
      }
      setItems((current) => [...current, data as ProjectMediaItem]);
      setAlt("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setStatus(pl.showcase.uploaded);
      router.refresh();
    } catch {
      setError(pl.showcase.imageReadError);
    } finally {
      setBusy(false);
    }
  }

  async function change(id: string, method: "PATCH" | "DELETE", body?: unknown) {
    setBusy(true);
    setError(null);
    const response = await requestJson<ProjectMediaList>(`${base}/${encodeURIComponent(id)}`, {
      method,
      body,
    });
    setBusy(false);
    if (!response.ok) {
      setError(response.error);
      return;
    }
    setItems(response.data.items);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {pl.showcase.mediaLead(MAX_MEDIA_PER_PROJECT)}
      </p>

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-4 text-sm">
          {pl.showcase.mediaEmpty}
        </p>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={pl.showcase.gallery}>
          {items.map((item, index) => (
            <li key={item.id} className="space-y-2 rounded-md border border-border bg-card p-2">
              <div className="relative overflow-hidden rounded">
                <Image
                  src={item.url}
                  alt={item.alt}
                  width={item.width}
                  height={item.height}
                  unoptimized
                  className="aspect-video w-full object-cover"
                />
                {index === 0 ? (
                  <Badge variant="default" className="absolute left-2 top-2">
                    {pl.showcase.cover}
                  </Badge>
                ) : null}
              </div>
              <AltEditor
                item={item}
                disabled={busy}
                onSave={(value) => change(item.id, "PATCH", { alt: value })}
              />
              <div className="flex flex-wrap gap-1.5">
                {index > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => change(item.id, "PATCH", { makeCover: true })}
                  >
                    <Star className="h-4 w-4" aria-hidden="true" />
                    {pl.showcase.makeCover}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy || index === 0}
                  aria-label={`${pl.showcase.moveUp}: ${item.alt}`}
                  onClick={() => change(item.id, "PATCH", { move: "up" })}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy || index === items.length - 1}
                  aria-label={`${pl.showcase.moveDown}: ${item.alt}`}
                  onClick={() => change(item.id, "PATCH", { move: "down" })}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  aria-label={`${pl.showcase.delete}: ${item.alt}`}
                  onClick={() => {
                    if (window.confirm(pl.showcase.deleteConfirm)) void change(item.id, "DELETE");
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {pl.showcase.delete}
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {full ? (
        <p className="text-sm text-muted-foreground">
          {pl.showcase.mediaLimit(MAX_MEDIA_PER_PROJECT)}
        </p>
      ) : (
        <form
          onSubmit={upload}
          className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-file`}>{pl.showcase.fileLabel}</Label>
            <Input
              ref={fileInputRef}
              id={`${formId}-file`}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-alt`}>{pl.showcase.altLabel}</Label>
            <Input
              id={`${formId}-alt`}
              value={alt}
              onChange={(event) => setAlt(event.target.value)}
              maxLength={200}
              placeholder={pl.showcase.altPlaceholder}
              aria-invalid={altError ? true : undefined}
              aria-describedby={altError ? `${formId}-alt-error` : undefined}
            />
            {altError ? <FieldError id={`${formId}-alt-error`}>{altError}</FieldError> : null}
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy}>
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {busy ? pl.showcase.uploading : pl.showcase.upload}
            </Button>
          </div>
        </form>
      )}

      <div aria-live="polite">
        {error ? (
          <Alert variant="error" role="alert">
            {error}
          </Alert>
        ) : null}
        {status ? <FieldHint>{status}</FieldHint> : null}
      </div>
    </div>
  );
}

function AltEditor({
  item,
  disabled,
  onSave,
}: {
  item: ProjectMediaItem;
  disabled: boolean;
  onSave: (alt: string) => void;
}) {
  const [value, setValue] = React.useState(item.alt);
  const inputId = React.useId();
  const changed = value.trim() !== item.alt && value.trim().length >= 3;
  return (
    <div className="flex items-end gap-1.5">
      <div className="min-w-0 flex-1 space-y-1">
        <Label htmlFor={inputId} className="text-xs">
          {pl.showcase.altLabel}
        </Label>
        <Input
          id={inputId}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={200}
          className="h-9 text-sm"
        />
      </div>
      {changed ? (
        <Button type="button" size="sm" disabled={disabled} onClick={() => onSave(value.trim())}>
          {pl.showcase.saveAlt}
        </Button>
      ) : null}
    </div>
  );
}
