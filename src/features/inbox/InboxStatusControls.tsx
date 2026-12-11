"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requestJson } from "@/features/api-client";
import { pl } from "@/features/i18n/pl";
import type { InboxItem, RequestStatusValue } from "@/server/api-types";

export function InboxStatusControls({
  requestId,
  status,
  projectTitle,
}: {
  requestId: string;
  status: RequestStatusValue;
  projectTitle: string;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  async function update(next: RequestStatusValue) {
    setPending(true);
    setMessage(null);
    const response = await requestJson<InboxItem>(`/api/inbox/${requestId}`, {
      method: "PATCH",
      body: { status: next },
    });
    setPending(false);
    setMessage(response.ok ? pl.inbox.statusUpdated : `${pl.inbox.updateFailed} ${response.error}`);
    if (response.ok) router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "ACCEPTED" ? (
        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={() => void update("ACCEPTED")}
          aria-label={`${pl.inbox.accept}: ${projectTitle}`}
        >
          {pl.inbox.accept}
        </Button>
      ) : null}
      {status !== "REJECTED" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => void update("REJECTED")}
          aria-label={`${pl.inbox.reject}: ${projectTitle}`}
        >
          {pl.inbox.reject}
        </Button>
      ) : null}
      {status !== "NEW" ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => void update("NEW")}
        >
          {pl.inbox.reopen}
        </Button>
      ) : null}
      <span role="status" aria-live="polite" className="text-xs text-muted-foreground">
        {message}
      </span>
    </div>
  );
}
