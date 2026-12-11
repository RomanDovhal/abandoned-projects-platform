/** Prisma selections and mappers from database rows to the public API shapes. */
import type { Prisma } from "@prisma/client";
import type { GitHubStats, ProjectDetail, ProjectSummary, PublicAuthor } from "../api-types";
import { githubPreviewImage, mediaUrl, parseVideoUrl } from "../showcase";

export const publicAuthorSelect = {
  id: true,
  name: true,
  githubLogin: true,
  image: true,
} satisfies Prisma.UserSelect;

/** Media metadata only — image bytes are never loaded with projects. */
export const mediaMetaSelect = {
  id: true,
  alt: true,
  width: true,
  height: true,
  position: true,
} satisfies Prisma.ProjectMediaSelect;

export const projectWithOwnerInclude = {
  owner: { select: publicAuthorSelect },
  media: { select: mediaMetaSelect, orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.ProjectInclude;

export type ProjectWithOwner = Prisma.ProjectGetPayload<{
  include: typeof projectWithOwnerInclude;
}>;

export function toPublicAuthor(user: {
  id: string;
  name: string | null;
  githubLogin: string | null;
  image: string | null;
}): PublicAuthor {
  return {
    id: user.id,
    name: user.name,
    githubLogin: user.githubLogin,
    image: user.image,
  };
}

export function toGitHubStats(project: {
  githubOwnerLogin: string | null;
  githubStars: number | null;
  githubLanguage: string | null;
  githubTopics: string[];
  githubPushedAt: Date | null;
  repoFullName: string;
}): GitHubStats {
  return {
    ownerLogin: project.githubOwnerLogin ?? project.repoFullName.split("/")[0] ?? null,
    stars: project.githubStars,
    language: project.githubLanguage,
    topics: project.githubTopics,
    pushedAt: project.githubPushedAt?.toISOString() ?? null,
  };
}

function toMediaItem(media: ProjectWithOwner["media"][number]) {
  return {
    id: media.id,
    url: mediaUrl(media.id),
    alt: media.alt,
    width: media.width,
    height: media.height,
  };
}

/** First uploaded photo, otherwise GitHub's generated preview of the repository. */
export function toCover(project: Pick<ProjectWithOwner, "media" | "repoFullName" | "title">) {
  const first = project.media[0];
  if (first) return { kind: "upload" as const, ...toMediaItem(first) };
  return {
    kind: "github" as const,
    id: null,
    url: githubPreviewImage(project.repoFullName),
    alt: `Podgląd repozytorium ${project.repoFullName} na GitHubie`,
    width: 1200,
    height: 600,
  };
}

export function toProjectSummary(project: ProjectWithOwner): ProjectSummary {
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    tags: project.tags,
    subcategories: project.subcategories,
    audiences: project.audiences,
    stack: project.stack,
    readiness: project.readiness,
    licence: project.licence,
    // Harvested projects only offer what the licence allows — never a handover or co-authoring.
    mode: project.source === "GITHUB" ? "USE" : project.mode,
    repoUrl: project.repoUrl,
    repoFullName: project.repoFullName,
    whatWorks: project.whatWorks,
    whatMissing: project.whatMissing,
    owner: project.owner ? toPublicAuthor(project.owner) : null,
    createdAt: project.createdAt.toISOString(),
    source: project.source,
    github: toGitHubStats(project),
    cover: toCover(project),
  };
}

export function toProjectDetail(project: ProjectWithOwner): ProjectDetail {
  return {
    ...toProjectSummary(project),
    linkedinText: project.linkedinText,
    updatedAt: project.updatedAt.toISOString(),
    description: project.description,
    requirements: project.requirements,
    videoUrl: project.videoUrl,
    videoEmbedUrl: parseVideoUrl(project.videoUrl)?.embedUrl ?? null,
    demoUrl: project.demoUrl,
    media: project.media.map(toMediaItem),
    published: project.published,
  };
}
