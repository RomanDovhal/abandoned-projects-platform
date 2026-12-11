import type { Metadata, Viewport } from "next";
import type * as React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { pl } from "@/features/i18n/pl";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: `${pl.brand.name} — ${pl.brand.slogan}`,
  description: pl.brand.description,
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
