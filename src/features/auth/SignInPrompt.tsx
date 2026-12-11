import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { SignInButtons } from "./SignInButtons";

export function SignInPrompt({
  title,
  lead,
  redirectTo,
}: {
  title: string;
  lead: string;
  redirectTo: string;
}) {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <CardDescription className="text-base">{lead}</CardDescription>
      </CardHeader>
      <CardContent>
        <SignInButtons redirectTo={redirectTo} size="lg" />
      </CardContent>
    </Card>
  );
}
