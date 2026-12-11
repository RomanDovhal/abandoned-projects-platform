import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignInButtons } from "@/features/auth/SignInButtons";
import { authorDisplayName } from "@/features/projects/AuthorChip";
import { pl } from "@/features/i18n/pl";
import { signOut } from "@/server/auth";
import { getCurrentAuthor } from "@/server/session";

export async function AuthStatus() {
  const author = await getCurrentAuthor();

  if (!author) {
    return <SignInButtons redirectTo="/skrzynka" size="sm" />;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">{pl.auth.signedInAs(authorDisplayName(author))}</span>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <Button type="submit" size="sm" variant="ghost">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {pl.auth.signOut}
        </Button>
      </form>
    </div>
  );
}
