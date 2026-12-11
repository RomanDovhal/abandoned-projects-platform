import { NextResponse } from "next/server";
import {
  jsonError,
  MALFORMED_BODY_MESSAGE,
  NOT_FOUND_MESSAGE,
  readJsonBody,
  validationError,
} from "@/server/http";
import { createSeekerRequest } from "@/server/requests";
import { enforceAnonymousGuard } from "@/server/security/anti-spam";
import { createRequestSchema } from "@/server/validation";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (body === undefined || typeof body !== "object" || body === null) {
    return jsonError(400, MALFORMED_BODY_MESSAGE);
  }

  const honeypot = (body as Record<string, unknown>).website;
  const guard = enforceAnonymousGuard(request.headers, "requests", honeypot);
  if (!guard.ok) return jsonError(guard.status, guard.error);

  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const created = await createSeekerRequest(parsed.data);
  if (!created) return jsonError(404, NOT_FOUND_MESSAGE);
  return NextResponse.json(created, { status: 201 });
}
