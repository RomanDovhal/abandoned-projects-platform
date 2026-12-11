import { NextResponse, type NextRequest } from "next/server";
import type { InboxResponse } from "@/server/api-types";
import { jsonError, UNAUTHORIZED_MESSAGE } from "@/server/http";
import { listInbox } from "@/server/requests";
import { getCurrentAuthor } from "@/server/session";
import { inboxQuerySchema } from "@/server/validation";

export async function GET(request: NextRequest) {
  const author = await getCurrentAuthor();
  if (!author) return jsonError(401, UNAUTHORIZED_MESSAGE);
  const { status } = inboxQuerySchema.parse({
    status: request.nextUrl.searchParams.get("status") ?? undefined,
  });
  return NextResponse.json<InboxResponse>({ items: await listInbox(author.id, status) });
}
