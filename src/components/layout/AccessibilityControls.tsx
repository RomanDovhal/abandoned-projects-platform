"use client";

import * as React from "react";
import { Contrast, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pl } from "@/features/i18n/pl";

const CONTRAST_KEY = "abandoned-projects:contrast";
const FONT_SIZE_KEY = "abandoned-projects:font-size";
const PREFS_EVENT = "abandoned-projects:a11y-change";

function subscribePrefs(callback: () => void): () => void {
  const onChange = () => callback();
  window.addEventListener("storage", onChange);
  window.addEventListener(PREFS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PREFS_EVENT, onChange);
  };
}

function readPref(key: string, expectedValue: string): boolean {
  try {
    return window.localStorage.getItem(key) === expectedValue;
  } catch {
    return false;
  }
}

function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access restrictions
  }
  window.dispatchEvent(new Event(PREFS_EVENT));
}

export function AccessibilityControls() {
  const highContrast = React.useSyncExternalStore(
    subscribePrefs,
    () => readPref(CONTRAST_KEY, "high"),
    () => false,
  );

  const largeFont = React.useSyncExternalStore(
    subscribePrefs,
    () => readPref(FONT_SIZE_KEY, "large"),
    () => false,
  );

  React.useEffect(() => {
    document.documentElement.dataset.contrast = highContrast ? "high" : "normal";
    document.documentElement.dataset.fontSize = largeFont ? "large" : "normal";
  }, [highContrast, largeFont]);

  return (
    <div
      role="group"
      aria-label={pl.a11y.toolbarLabel}
      className="flex flex-wrap items-center gap-2"
    >
      <Button
        type="button"
        variant={highContrast ? "default" : "outline"}
        size="sm"
        aria-pressed={highContrast}
        onClick={() => writePref(CONTRAST_KEY, highContrast ? "normal" : "high")}
      >
        <Contrast className="h-4 w-4" aria-hidden="true" />
        <span>{pl.a11y.highContrast}</span>
      </Button>
      <Button
        type="button"
        variant={largeFont ? "default" : "outline"}
        size="sm"
        aria-pressed={largeFont}
        onClick={() => writePref(FONT_SIZE_KEY, largeFont ? "normal" : "large")}
      >
        <Type className="h-4 w-4" aria-hidden="true" />
        <span>{pl.a11y.largeFont}</span>
      </Button>
    </div>
  );
}
