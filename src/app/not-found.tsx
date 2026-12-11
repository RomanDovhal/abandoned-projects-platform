import Link from "next/link";
import { Button } from "@/components/ui/button";
import { pl } from "@/features/i18n/pl";

export default function NotFound() {
  return (
    <div className="max-w-2xl space-y-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">{pl.errors.notFoundTitle}</h1>
      <p className="text-muted-foreground">{pl.errors.notFoundBody}</p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">{pl.errors.backHome}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/projekty">{pl.nav.catalogue}</Link>
        </Button>
      </div>
    </div>
  );
}
