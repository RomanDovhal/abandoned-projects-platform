import Image from "next/image";
import type { ProjectSummary, PublicAuthor } from "@/server/api-types";

export function authorDisplayName(author: PublicAuthor): string {
  return author.name ?? (author.githubLogin ? `@${author.githubLogin}` : "Autor");
}

export function AuthorChip({ author }: { author: PublicAuthor }) {
  const name = authorDisplayName(author);
  const isGitHubAvatar = author.image?.startsWith("https://avatars.githubusercontent.com/");
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      {author.image && isGitHubAvatar ? (
        <Image
          src={author.image}
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 rounded-full border border-border"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-xs font-bold"
        >
          {name.replace("@", "").charAt(0).toUpperCase()}
        </span>
      )}
      <span>
        <span className="font-medium">{name}</span>
        {author.name && author.githubLogin ? (
          <span className="text-muted-foreground"> · @{author.githubLogin}</span>
        ) : null}
      </span>
    </span>
  );
}

/** The Abandoned Projects author, or — for projects harvested from GitHub — the GitHub owner with stars. */
export function ProjectAuthor({
  project,
}: {
  project: Pick<ProjectSummary, "owner" | "github" | "source">;
}) {
  if (project.owner) return <AuthorChip author={project.owner} />;
  const login = project.github.ownerLogin;
  if (!login) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      <AuthorChip
        author={{
          id: `github:${login}`,
          name: null,
          githubLogin: login,
          image: `https://avatars.githubusercontent.com/${encodeURIComponent(login)}`,
        }}
      />
      {project.github.stars !== null ? <span>· {project.github.stars} ★</span> : null}
    </span>
  );
}
