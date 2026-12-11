import type { Metadata } from "next";
import { AssistantChat } from "@/features/assistant/AssistantChat";
import { pl } from "@/features/i18n/pl";

export const metadata: Metadata = {
  title: `${pl.assistant.title} — ${pl.brand.name}`,
};

export default function AssistantPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{pl.assistant.title}</h1>
        <p className="text-muted-foreground">{pl.assistant.lead}</p>
        <p className="text-xs text-muted-foreground">{pl.needs.privacyNotice}</p>
      </header>
      <AssistantChat />
    </div>
  );
}
