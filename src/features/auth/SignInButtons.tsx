import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pl } from "@/features/i18n/pl";
import { signIn } from "@/server/auth";
import { isDemoLoginEnabled, isGitHubOAuthConfigured } from "@/server/session";

/** GitHub sign-in (server action) plus the local-only demo shortcut when it is enabled. */
export function SignInButtons({
  redirectTo,
  size = "default",
}: {
  redirectTo: string;
  size?: "default" | "sm" | "lg";
}) {
  const githubReady = isGitHubOAuthConfigured();
  const demo = isDemoLoginEnabled();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {githubReady ? (
        <form
          action={async () => {
            "use server";
            await signIn("github", { redirectTo });
          }}
        >
          <Button type="submit" size={size}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {pl.auth.signIn}
          </Button>
        </form>
      ) : null}
      {demo ? (
        <Button asChild size={size} variant={githubReady ? "outline" : "default"}>
          <Link
            href={`/api/dev/demo-login?next=${encodeURIComponent(redirectTo)}`}
            prefetch={false}
          >
            {pl.auth.demoSignIn}
          </Link>
        </Button>
      ) : null}
      {!githubReady && !demo ? (
        <p className="text-sm text-muted-foreground">{pl.auth.notConfigured}</p>
      ) : null}
    </div>
  );
}
