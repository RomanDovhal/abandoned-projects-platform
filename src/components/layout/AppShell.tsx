import Link from "next/link";
import type * as React from "react";
import { pl } from "@/features/i18n/pl";
import { AccessibilityControls } from "./AccessibilityControls";
import { AuthStatus } from "./AuthStatus";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a href="#main-content" className="skip-link">
        {pl.a11y.skipToContent}
      </a>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-extrabold text-primary-foreground"
              >
                SL
              </span>
              <span>{pl.brand.name}</span>
            </Link>

            <nav
              aria-label={pl.nav.ariaLabel}
              className="flex flex-wrap items-center gap-4 text-sm"
            >
              <Link href="/projekty" className="font-medium text-foreground hover:underline">
                {pl.nav.catalogue}
              </Link>
              <Link href="/asystent" className="font-medium text-foreground hover:underline">
                {pl.nav.assistant}
              </Link>
              <Link href="/dodaj" className="font-medium text-foreground hover:underline">
                {pl.nav.addProject}
              </Link>
              <Link href="/skrzynka" className="font-medium text-foreground hover:underline">
                {pl.nav.inbox}
              </Link>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <AuthStatus />
            <AccessibilityControls />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
      >
        {children}
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:px-6">
          <p>{pl.footer.note}</p>
          <p>
            {pl.needs.privacyNotice}{" "}
            <Link href="/prywatnosc" className="font-medium underline">
              {pl.privacy.footerLink}
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
