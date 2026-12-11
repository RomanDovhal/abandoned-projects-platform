import { beforeEach, describe, expect, it, vi } from "vitest";

type AuthConfig = {
  callbacks: {
    session: (args: {
      session: { user: Record<string, unknown> };
      user: { id: string };
    }) => Promise<{
      user: Record<string, unknown>;
    }>;
  };
  events: { signIn: (args: { user: { id?: string }; profile?: unknown }) => Promise<void> };
};

const { db, nextAuth, auth } = vi.hoisted(() => ({
  db: {
    user: { findUnique: vi.fn(), update: vi.fn() },
    account: { findFirst: vi.fn() },
    session: { create: vi.fn() },
  },
  nextAuth: { config: null as unknown },
  auth: vi.fn(),
}));
vi.mock("@/server/db", () => ({ db }));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));
vi.mock("next-auth/providers/github", () => ({ default: (options: unknown) => options }));
vi.mock("next-auth", () => ({
  default: (config: unknown) => {
    nextAuth.config = config;
    return { handlers: {}, auth, signIn: vi.fn(), signOut: vi.fn() };
  },
}));

import { getAuthorGitHubToken } from "@/server/auth";
import { createDemoSession } from "@/server/demo-login";
import { getCurrentAuthor } from "@/server/session";

const config = () => nextAuth.config as AuthConfig;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Auth.js configuration", () => {
  it("adds the id and GitHub login to the session and nothing else", async () => {
    db.user.findUnique.mockResolvedValue({ githubLogin: "marek-dev" });

    const session = await config().callbacks.session({
      session: { user: { name: "Marek", email: "marek@example.com" } },
      user: { id: "u1" },
    });

    expect(session.user).toEqual({
      name: "Marek",
      email: "marek@example.com",
      id: "u1",
      githubLogin: "marek-dev",
    });
    expect(JSON.stringify(session)).not.toContain("token");
  });

  it("stores the GitHub login on sign-in", async () => {
    await config().events.signIn({ user: { id: "u1" }, profile: { login: "marek-dev" } });

    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { githubLogin: "marek-dev" },
    });
  });

  it("ignores sign-ins without a GitHub profile", async () => {
    await config().events.signIn({ user: { id: "u1" }, profile: {} });

    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("reads the author's GitHub token on the server only", async () => {
    db.account.findFirst.mockResolvedValueOnce({ access_token: "gho_secret" });
    await expect(getAuthorGitHubToken("u1")).resolves.toBe("gho_secret");

    db.account.findFirst.mockResolvedValueOnce(null);
    await expect(getAuthorGitHubToken("u1")).resolves.toBeNull();
  });
});

describe("getCurrentAuthor", () => {
  it("returns null for anonymous visitors", async () => {
    auth.mockResolvedValue(null);

    await expect(getCurrentAuthor()).resolves.toBeNull();
  });

  it("returns only public author fields", async () => {
    auth.mockResolvedValue({
      user: { id: "u1", name: "Marek", githubLogin: "marek-dev", image: null, email: "m@x.pl" },
    });

    await expect(getCurrentAuthor()).resolves.toEqual({
      id: "u1",
      name: "Marek",
      githubLogin: "marek-dev",
      image: null,
    });
  });
});

describe("createDemoSession", () => {
  it("returns null when the demo author is not seeded", async () => {
    db.user.findUnique.mockResolvedValue(null);

    await expect(createDemoSession("ghost")).resolves.toBeNull();
    expect(db.session.create).not.toHaveBeenCalled();
  });

  it("creates a one-day database session with a random token", async () => {
    db.user.findUnique.mockResolvedValue({ id: "u1" });

    const token = await createDemoSession("marek-dev");

    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const data = db.session.create.mock.calls[0]?.[0].data;
    expect(data).toMatchObject({ sessionToken: token, userId: "u1" });
    expect(data.expires.getTime()).toBeGreaterThan(Date.now() + 23 * 60 * 60 * 1000);
  });
});
