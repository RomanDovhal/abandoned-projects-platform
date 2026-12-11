import type { Metadata } from "next";
import { pl } from "@/features/i18n/pl";

export const metadata: Metadata = {
  title: `${pl.privacy.title} — ${pl.brand.name}`,
};

export default function PrivacyPage() {
  return (
    <article className="max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{pl.privacy.title}</h1>
        <p className="text-muted-foreground">{pl.privacy.lead}</p>
      </header>
      {pl.privacy.sections.map((section) => (
        <section key={section.heading} className="space-y-2">
          <h2 className="text-xl font-semibold">{section.heading}</h2>
          <p className="leading-relaxed">{section.body}</p>
        </section>
      ))}
    </article>
  );
}
