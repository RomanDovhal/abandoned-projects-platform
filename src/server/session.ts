import { auth } from "./auth";

export interface CurrentAuthor {
  id: string;
  name: string | null;
  githubLogin: string | null;
  image: string | null;
}

/** The signed-in author, or `null` for anonymous seekers. Never includes OAuth tokens. */
export async function getCurrentAuthor(): Promise<CurrentAuthor | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;
  return {
    id: user.id,
    name: user.name ?? null,
    githubLogin: user.githubLogin ?? null,
    image: user.image ?? null,
  };
}

export {
  createDemoSession,
  DEMO_SESSION_COOKIE,
  DEMO_SESSION_MAX_AGE_SECONDS,
  isDemoLoginEnabled,
  isGitHubOAuthConfigured,
} from "./demo-login";
