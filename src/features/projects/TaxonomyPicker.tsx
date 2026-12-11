"use client";

import * as React from "react";
import { cn } from "@/components/ui/utils";
import { pl } from "@/features/i18n/pl";
import { AUDIENCES, CATEGORIES } from "@/server/taxonomy";

function toggle(list: readonly string[], slug: string, max: number): string[] {
  if (list.includes(slug)) return list.filter((item) => item !== slug);
  return list.length >= max ? [...list] : [...list, slug];
}

function CheckboxChip({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring",
        checked ? "border-primary bg-primary/10 font-semibold" : "border-border bg-card",
        disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="h-4 w-4"
      />
      {label}
    </label>
  );
}

/** Fixed-taxonomy picker: subcategories grouped by category (1–max) and audiences (0–max). */
export function TaxonomyPicker({
  subcategories,
  audiences,
  onSubcategoriesChange,
  onAudiencesChange,
  maxSubcategories,
  maxAudiences,
  subcategoriesError,
  audiencesError,
}: {
  subcategories: string[];
  audiences: string[];
  onSubcategoriesChange: (next: string[]) => void;
  onAudiencesChange: (next: string[]) => void;
  maxSubcategories: number;
  maxAudiences: number;
  subcategoriesError?: React.ReactNode;
  audiencesError?: React.ReactNode;
}) {
  const subsFull = subcategories.length >= maxSubcategories;
  const audFull = audiences.length >= maxAudiences;
  return (
    <div className="space-y-5">
      <fieldset className="space-y-3" aria-invalid={subcategoriesError ? true : undefined}>
        <legend className="text-sm font-medium">
          {pl.import.fieldSubcategories(maxSubcategories)}
        </legend>
        <p className="text-sm text-muted-foreground" role="status">
          {pl.import.selectedCount(subcategories.length, maxSubcategories)}
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {CATEGORIES.map((category) => (
            <fieldset key={category.slug} className="space-y-1.5">
              <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {category.name}
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {category.subcategories.map((sub) => {
                  const checked = subcategories.includes(sub.slug);
                  return (
                    <CheckboxChip
                      key={sub.slug}
                      label={sub.name}
                      checked={checked}
                      disabled={!checked && subsFull}
                      onChange={() =>
                        onSubcategoriesChange(toggle(subcategories, sub.slug, maxSubcategories))
                      }
                    />
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        {subcategoriesError}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{pl.import.fieldAudiences(maxAudiences)}</legend>
        <div className="flex flex-wrap gap-1.5">
          {AUDIENCES.map((audience) => {
            const checked = audiences.includes(audience.slug);
            return (
              <CheckboxChip
                key={audience.slug}
                label={audience.name}
                checked={checked}
                disabled={!checked && audFull}
                onChange={() => onAudiencesChange(toggle(audiences, audience.slug, maxAudiences))}
              />
            );
          })}
        </div>
        {audiencesError}
      </fieldset>
    </div>
  );
}
