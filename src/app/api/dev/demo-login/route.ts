import { NextResponse, type NextRequest } from "next/server";
import {
  createDemoSession,
  DEMO_SESSION_COOKIE,
  DEMO_SESSION_MAX_AGE_SECONDS,
  isDemoLoginEnabled,
} from "@/server/session";

/** Local-only sign-in as the seeded demo author (see `isDemoLoginEnabled`). */
export async function GET(request: NextRequest) {
  if (!isDemoLoginEnabled()) {
    return NextResponse.json({ error: "Nie znaleziono zasobu." }, { status: 404 });
  }

  const sessionToken = await createDemoSession();
  if (!sessionToken) {
    return NextResponse.json(
      { error: "Brak konta demo w bazie — uruchom najpierw `pnpm seed`." },
      { status: 404 },
    );
  }

  const next = request.nextUrl.searchParams.get("next") ?? "/skrzynka";
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/skrzynka";
  const response = NextResponse.redirect(new URL(target, request.nextUrl.origin));
  response.cookies.set(DEMO_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: DEMO_SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
