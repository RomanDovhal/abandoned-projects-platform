import { audienceName, getCategoryOfSubcategory, subcategoryName } from "./taxonomy";

/** Human-readable taxonomy labels ("Kategoria: podkategoria", audiences) for embeddings and prompts. */
export function taxonomyLabels(
  subcategories: readonly string[],
  audiences: readonly string[],
): string {
  const subs = subcategories.map((slug) => {
    const category = getCategoryOfSubcategory(slug);
    return category ? `${category.name}: ${subcategoryName(slug)}` : subcategoryName(slug);
  });
  return [...subs, ...audiences.map(audienceName)].join("; ");
}

/**
 * Text embedded for semantic search of projects. Shared by the app and `prisma/seed.ts`, so
 * seeded and newly published projects live in the same vector space.
 */
export function projectEmbeddingText(project: {
  title: string;
  summary: string;
  tags: readonly string[];
  subcategories?: readonly string[];
  audiences?: readonly string[];
  whatWorks: readonly string[];
  stack: readonly string[];
}): string {
  return [
    project.title,
    project.summary,
    taxonomyLabels(project.subcategories ?? [], project.audiences ?? []),
    project.tags.join(" "),
    project.whatWorks.join(" "),
    project.stack.join(" "),
  ]
    .filter(Boolean)
    .join("\n");
}

export function needEmbeddingText(need: {
  title: string;
  description: string;
  tags: readonly string[];
  subcategories?: readonly string[];
  audiences?: readonly string[];
}): string {
  return [
    need.title,
    need.description,
    taxonomyLabels(need.subcategories ?? [], need.audiences ?? []),
    need.tags.join(" "),
  ]
    .filter(Boolean)
    .join("\n");
}
