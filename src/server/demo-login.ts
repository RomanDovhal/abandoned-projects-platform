import { randomBytes } from "node:crypto";
import { db } from "./db";

export function isGitHubOAuthConfigured(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return Boolean(env.AUTH_GITHUB_ID?.trim() && env.AUTH_GITHUB_SECRET?.trim());
}

/**
 * Local-development shortcut to act as the seeded demo author without a GitHub OAuth App.
 * Enabled only when `DEMO_LOGIN=true` AND the app is not a production build, so it can
 * never be switched on in a deployed environment.
 */
export function isDemoLoginEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env.NODE_ENV !== "production" && env.DEMO_LOGIN?.trim().toLowerCase() === "true";
}

export const DEMO_SESSION_COOKIE = "authjs.session-token";
export const DEMO_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

/** Creates an Auth.js database session for the demo author; returns the session token. */
export async function createDemoSession(
  githubLogin: string = process.env.DEMO_LOGIN_USER?.trim() || "marek-dev",
): Promise<string | null> {
  const user = await db.user.findUnique({ where: { githubLogin }, select: { id: true } });
  if (!user) return null;
  const sessionToken = randomBytes(32).toString("hex");
  await db.session.create({
    data: {
      sessionToken,
      userId: user.id,
      expires: new Date(Date.now() + DEMO_SESSION_MAX_AGE_SECONDS * 1000),
    },
  });
  return sessionToken;
}
