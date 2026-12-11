import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { type DefaultSession } from "next-auth";
import GitHub from "next-auth/providers/github";
import { db } from "./db";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      githubLogin: string | null;
    } & DefaultSession["user"];
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: {
    strategy: "database",
  },
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID ?? "",
      clientSecret: process.env.AUTH_GITHUB_SECRET ?? "",
      authorization: {
        params: {
          scope: "read:user user:email public_repo",
        },
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      const dbUser = await db.user.findUnique({
        where: { id: user.id },
        select: { githubLogin: true },
      });

      // Strictly expose only public author metadata — never return GitHub access tokens.
      session.user.id = user.id;
      session.user.githubLogin = dbUser?.githubLogin ?? null;
      return session;
    },
  },
  events: {
    async signIn({ user, profile }) {
      const login =
        profile &&
        typeof profile === "object" &&
        "login" in profile &&
        typeof profile.login === "string"
          ? profile.login
          : null;
      if (user.id && login) {
        await db.user.update({
          where: { id: user.id },
          data: { githubLogin: login },
        });
      }
    },
  },
});

/**
 * Server-only helper to fetch the authenticated author's GitHub OAuth access token
 * from the database. Never pass this token to client components or API responses.
 */
export async function getAuthorGitHubToken(userId: string): Promise<string | null> {
  const account = await db.account.findFirst({
    where: {
      userId,
      provider: "github",
    },
    select: {
      access_token: true,
    },
  });
  return account?.access_token ?? null;
}
