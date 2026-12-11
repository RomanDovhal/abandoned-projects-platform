"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";

/**
 * "To Twój projekt?" — the GitHub owner of a harvested repository can take over its card
 * (to improve it or hide it). Ownership is verified on the server by the GitHub login.
 */
export function ClaimProjectBox({
  slug,
  ownerLogin,
  viewer,
  signIn,
}: {
  slug: string;
  ownerLogin: string;
  viewer: "anonymous" | "owner" | "other";
  /** Server-rendered sign-in buttons (they use a server action). */
  signIn: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function claim() {
    setPending(true);
    setError(null);
    const response = await requestJson<{ slug: string }>(
      `/api/projects/${encodeURIComponent(slug)}/claim`,
      { method: "POST", body: {} },
    );
    if (!response.ok) {
      setPending(false);
      setError(response.error);
      return;
    }
    router.push(`/projekty/${response.data.slug}/edytuj`);
  }

  return (
    <Card id="przejmij" className="scroll-mt-6 border-dashed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
          {pl.projectCard.claimTitle}
        </CardTitle>
        <CardDescription>{pl.projectCard.claimBody}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {viewer === "anonymous" ? (
          signIn
        ) : viewer === "owner" ? (
          <Button type="button" onClick={claim} disabled={pending}>
            {pending ? pl.projectCard.claiming : pl.projectCard.claimButton}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            {pl.projectCard.claimNotOwner(ownerLogin)}
          </p>
        )}
        {error ? (
          <Alert variant="error" role="alert">
            {error}
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
