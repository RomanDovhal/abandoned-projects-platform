"use client";

import type * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label, Select } from "@/components/ui/input";
import { cn } from "@/components/ui/utils";
import type { FieldA11y } from "@/features/forms/field-errors";
import { pl } from "@/features/i18n/pl";
import type { HandoverModeValue, ReadinessLevelValue } from "@/server/api-types";
import { getLicenceInfo, LICENCES, UNKNOWN_LICENCE } from "@/server/licences";
import { parseVideoUrl } from "@/server/showcase";
import { HANDOVER_MODES, READINESS_LEVELS } from "@/server/validation";

/** Field wiring shared by every section of the project form. */
export interface SectionFieldProps {
  a11y: FieldA11y;
  fieldError: (name: string) => React.ReactNode;
}

const PROVIDER_NAMES = { youtube: "YouTube", vimeo: "Vimeo", loom: "Loom" } as const;

/** Video link (with live provider recognition) and demo link. */
export function VideoSection({
  a11y: { id, invalid, describedBy },
  fieldError,
  video,
  onVideoChange,
  demoUrl,
}: SectionFieldProps & {
  video: string;
  onVideoChange: (value: string) => void;
  demoUrl: string | null;
}) {
  const parsedVideo = parseVideoUrl(video);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{pl.showcase.video}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={id("videoUrl")}>{pl.showcase.fieldVideo}</Label>
          <Input
            id={id("videoUrl")}
            name="videoUrl"
            type="url"
            inputMode="url"
            value={video}
            onChange={(event) => onVideoChange(event.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            aria-invalid={invalid("videoUrl")}
            aria-describedby={describedBy("videoUrl", true)}
          />
          <FieldHint id={`${id("videoUrl")}-hint`}>
            {video.trim()
              ? parsedVideo
                ? pl.showcase.videoRecognised(PROVIDER_NAMES[parsedVideo.provider])
                : pl.showcase.videoInvalid
              : pl.showcase.fieldVideoHint}
          </FieldHint>
          {fieldError("videoUrl")}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={id("demoUrl")}>{pl.showcase.fieldDemo}</Label>
          <Input
            id={id("demoUrl")}
            name="demoUrl"
            type="url"
            inputMode="url"
            defaultValue={demoUrl ?? ""}
            placeholder="https://"
            aria-invalid={invalid("demoUrl")}
            aria-describedby={describedBy("demoUrl")}
          />
          {fieldError("demoUrl")}
        </div>
      </CardContent>
    </Card>
  );
}

/** Readiness, licence (read-only when declared in the repository) and handover mode. */
export function DetailsSection({
  a11y: { id },
  readiness,
  licence,
  repoLicence,
  mode,
  onModeChange,
}: SectionFieldProps & {
  readiness: ReadinessLevelValue;
  licence: string;
  repoLicence?: string | null;
  mode: HandoverModeValue;
  onModeChange: (mode: HandoverModeValue) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{pl.projectCard.details}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={id("readiness")}>{pl.import.fieldReadiness}</Label>
            <Select
              id={id("readiness")}
              name="readiness"
              defaultValue={readiness}
              aria-describedby={`${id("readiness")}-hint`}
            >
              {READINESS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {pl.readiness[level]}
                </option>
              ))}
            </Select>
            <FieldHint id={`${id("readiness")}-hint`}>
              {READINESS_LEVELS.map(
                (level) => `${pl.readiness[level]}: ${pl.showcase.stages[level]}`,
              ).join(" ")}
            </FieldHint>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={id("licence")}>{pl.import.fieldLicence}</Label>
            {repoLicence ? (
              <>
                <Input
                  id={id("licence")}
                  value={repoLicence}
                  readOnly
                  aria-describedby={`${id("licence")}-hint`}
                />
                <FieldHint id={`${id("licence")}-hint`}>
                  {pl.import.licenceFromRepo(getLicenceInfo(repoLicence).name)}
                </FieldHint>
              </>
            ) : (
              <>
                <Select
                  id={id("licence")}
                  name="licence"
                  defaultValue={licence}
                  aria-describedby={`${id("licence")}-hint`}
                >
                  {LICENCES.map((licence) => (
                    <option key={licence.spdx} value={licence.spdx}>
                      {licence.name}
                    </option>
                  ))}
                  <option value={UNKNOWN_LICENCE}>{pl.import.licenceOther}</option>
                </Select>
                <FieldHint id={`${id("licence")}-hint`}>{pl.import.licenceMissing}</FieldHint>
              </>
            )}
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">{pl.import.fieldMode}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {HANDOVER_MODES.map((value) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring",
                  mode === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                <input
                  type="radio"
                  name="mode"
                  value={value}
                  checked={mode === value}
                  onChange={() => onModeChange(value)}
                  className="h-4 w-4"
                />
                {pl.modes[value]}
              </label>
            ))}
          </div>
        </fieldset>
      </CardContent>
    </Card>
  );
}
