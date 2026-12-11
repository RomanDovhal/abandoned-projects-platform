import { NextResponse, type NextRequest } from "next/server";
import type { NeedListResponse } from "@/server/api-types";
import { jsonError, MALFORMED_BODY_MESSAGE, readJsonBody, validationError } from "@/server/http";
import { createNeed, listOpenNeeds } from "@/server/needs";
import { enforceAnonymousGuard } from "@/server/security/anti-spam";
import { createNeedSchema, needListQuerySchema } from "@/server/validation";

export async function GET(request: NextRequest) {
  const filters = needListQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );
  return NextResponse.json<NeedListResponse>({ items: await listOpenNeeds(filters) });
}

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (body === undefined || typeof body !== "object" || body === null) {
    return jsonError(400, MALFORMED_BODY_MESSAGE);
  }

  const honeypot = (body as Record<string, unknown>).website;
  const guard = enforceAnonymousGuard(request.headers, "needs", honeypot);
  if (!guard.ok) return jsonError(guard.status, guard.error);

  const parsed = createNeedSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  return NextResponse.json(await createNeed(parsed.data), { status: 201 });
}
