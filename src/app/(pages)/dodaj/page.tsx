import type { Metadata } from "next";
import { SignInPrompt } from "@/features/auth/SignInPrompt";
import { pl } from "@/features/i18n/pl";
import { ImportFlow } from "@/features/import/ImportFlow";
import { getCurrentAuthor } from "@/server/session";

export const metadata: Metadata = {
  title: `${pl.import.title} — ${pl.brand.name}`,
};

export default async function ImportPage() {
  const author = await getCurrentAuthor();
  if (!author) {
    return <SignInPrompt title={pl.import.title} lead={pl.import.signInLead} redirectTo="/dodaj" />;
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{pl.import.title}</h1>
        <p className="max-w-3xl text-muted-foreground">{pl.import.lead}</p>
      </header>
      <ImportFlow />
    </div>
  );
}
