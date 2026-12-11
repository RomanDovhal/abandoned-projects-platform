import { z } from "zod";
import type { GeneratedProjectCard } from "./api-types";
import { getAiProvider } from "./ai";
import { inspectPublicRepo } from "./github/client";
import { isKnownLicence, normalizeSpdx } from "./licences";
import {
  classifyText,
  isAudienceSlug,
  isSubcategorySlug,
  MAX_AUDIENCES,
  MAX_PROJECT_SUBCATEGORIES,
  sanitizeSlugs,
  taxonomyPromptSection,
} from "./taxonomy";
import { handoverModeSchema, readinessLevelSchema } from "./validation";

/** Everything the AI reads about a repository: GitHub metadata, README and (if fetched) files. */
export interface RepoMaterial {
  fullName: string;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  topics: string[];
  licence: string | null;
  ownerLogin: string;
  ownerAvatar: string | null;
  stars: number;
  pushedAt: string | null;
  readme: string;
  fileTree?: string[];
  manifests?: Record<string, string>;
}

export const aiCardSchema = z.object({
  title: z.string().trim().min(3).max(120),
  summary: z.string().trim().min(20).max(1500),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  subcategories: z.array(z.string().trim()).max(8).default([]),
  audiences: z.array(z.string().trim()).max(8).default([]),
  endUserTool: z.boolean().default(true),
  stack: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
  readiness: readinessLevelSchema,
  whatWorks: z.array(z.string().trim().min(2).max(200)).min(1).max(10),
  whatMissing: z.array(z.string().trim().min(2).max(200)).min(1).max(10),
  linkedinText: z.string().trim().min(20).max(2000),
  suggestedLicence: z.string().trim().min(1).max(60),
  suggestedMode: handoverModeSchema,
});

export type AiCard = z.infer<typeof aiCardSchema>;

export const CARD_SYSTEM_INSTRUCTION = [
  "Jesteś redaktorem Abandoned Projects — platformy, która daje drugie życie porzuconym projektom z GitHuba.",
  "Na podstawie metadanych repozytorium, README, licencji i plików konfiguracyjnych przygotuj polską",
  "kartę projektu zrozumiałą dla osoby nietechnicznej (np. właścicielki salonu, koordynatora NGO).",
  "Zwróć wyłącznie JSON z polami:",
  '{"title": string, "summary": string, "subcategories": string[], "audiences": string[], "tags": string[],',
  '"endUserTool": boolean, "stack": string[], "readiness": "PROTOTYPE"|"MVP"|"READY", "whatWorks": string[],',
  '"whatMissing": string[], "linkedinText": string, "suggestedLicence": string,',
  '"suggestedMode": "USE"|"CO_DEVELOP"|"TAKE_OVER"}',
  "- title: krótka polska nazwa z dopiskiem, do czego służy (max 80 znaków).",
  "- summary: 2–3 zdania prostym językiem: dla kogo i jaki problem rozwiązuje.",
  `- subcategories: 1–${MAX_PROJECT_SUBCATEGORIES} identyfikatory (slug) z listy PODKATEGORIE poniżej — co robi narzędzie.`,
  `- audiences: 0–${MAX_AUDIENCES} identyfikatory (slug) z listy ODBIORCY — dla kogo jest najbardziej przydatne.`,
  "  Używaj WYŁĄCZNIE identyfikatorów z list, nie wymyślaj nowych.",
  "- tags: 0–5 dodatkowych słów kluczowych małymi literami (np. „sms”, „pdf”), nie powtarzaj kategorii.",
  "- endUserTool: false, jeśli to biblioteka, framework, szablon dla programistów lub coś, czego",
  "  osoba nietechniczna nie użyje jako gotowego narzędzia; w przeciwnym razie true.",
  "- stack: technologie wykryte w plikach (np. Next.js, Python, PostgreSQL).",
  "- readiness: PROTOTYPE (szkic), MVP (działa podstawowy scenariusz) lub READY (gotowe do użycia).",
  "- whatWorks / whatMissing: 2–4 konkretne punkty każdy, bez zgadywania funkcji spoza materiałów.",
  "- linkedinText: post po polsku w pierwszej osobie autora (3–5 zdań), kończący się hasztagami",
  "  #NieMarnujPodajDalej #AbandonedProjects #OpenSource.",
  "- suggestedLicence: identyfikator SPDX licencji z repozytorium lub „MIT”, jeśli jej brak.",
  "- suggestedMode: USE, CO_DEVELOP lub TAKE_OVER — najlepiej pasujący sposób przekazania projektu.",
  "",
  taxonomyPromptSection(),
].join("\n");

export function buildCardPrompt(repo: RepoMaterial): string {
  const manifests = Object.entries(repo.manifests ?? {})
    .map(([name, content]) => `--- ${name} ---\n${content}`)
    .join("\n\n");
  return [
    // Keep `repoFullName:` first and `Opis z GitHuba:` second — the mock provider reads them.
    `repoFullName: ${repo.fullName}`,
    `Opis z GitHuba: ${repo.description ?? "(brak)"}`,
    `Główny język: ${repo.language ?? "(nieznany)"}`,
    `Tematy: ${repo.topics.join(", ") || "(brak)"}`,
    `Licencja: ${repo.licence ?? "(brak)"}`,
    `Gwiazdki: ${repo.stars}; ostatnia zmiana kodu: ${repo.pushedAt ?? "(nieznana)"}`,
    "",
    repo.fileTree?.length ? `Pliki w katalogu głównym:\n${repo.fileTree.join("\n")}\n` : "",
    "README (fragment):",
    repo.readme || "(brak README)",
    "",
    manifests ? `Pliki konfiguracyjne:\n${manifests}` : "",
  ].join("\n");
}

/**
 * The repo's declared licence always wins over the AI suggestion (normalised to SPDX). Without a
 * declared licence the suggestion is used, defaulting to MIT — the author still has to add it.
 */
export function resolveLicence(repoLicence: string | null, suggested: string): string {
  if (repoLicence?.trim()) return normalizeSpdx(repoLicence);
  return isKnownLicence(suggested) ? normalizeSpdx(suggested) : "MIT";
}

/** Keeps only taxonomy slugs; if the AI returned none, falls back to the keyword classifier. */
export function resolveTaxonomy(
  card: Pick<AiCard, "subcategories" | "audiences">,
  repo: RepoMaterial,
): { subcategories: string[]; audiences: string[] } {
  let subcategories = sanitizeSlugs(
    card.subcategories,
    isSubcategorySlug,
    MAX_PROJECT_SUBCATEGORIES,
  );
  let audiences = sanitizeSlugs(card.audiences, isAudienceSlug, MAX_AUDIENCES);
  if (subcategories.length === 0 || audiences.length === 0) {
    const guess = classifyText(
      [repo.fullName.replace(/[/_-]+/g, " "), repo.description, repo.topics.join(" "), repo.readme]
        .filter(Boolean)
        .join("\n"),
    );
    if (subcategories.length === 0) subcategories = guess.subcategories;
    if (audiences.length === 0) audiences = guess.audiences;
  }
  return { subcategories, audiences };
}

export function toGeneratedCard(repo: RepoMaterial, card: AiCard): GeneratedProjectCard {
  return {
    repoFullName: repo.fullName,
    repoUrl: repo.htmlUrl,
    title: card.title,
    summary: card.summary,
    tags: [...new Set(card.tags.map((tag) => tag.toLowerCase()))],
    ...resolveTaxonomy(card, repo),
    stack: card.stack,
    readiness: card.readiness,
    whatWorks: card.whatWorks,
    whatMissing: card.whatMissing,
    linkedinText: card.linkedinText,
    suggestedLicence: resolveLicence(repo.licence, card.suggestedLicence),
    suggestedMode: card.suggestedMode,
    repoLicence: repo.licence ? normalizeSpdx(repo.licence) : null,
    github: {
      ownerLogin: repo.ownerLogin,
      stars: repo.stars,
      language: repo.language,
      topics: repo.topics,
      pushedAt: repo.pushedAt,
    },
  };
}

/** Asks the AI for a Polish card draft from repository material. */
export async function cardFromMaterial(
  repo: RepoMaterial,
): Promise<{ card: GeneratedProjectCard; endUserTool: boolean }> {
  const raw = await getAiProvider().generateJson({
    prompt: buildCardPrompt(repo),
    systemInstruction: CARD_SYSTEM_INSTRUCTION,
    schema: aiCardSchema,
    task: "generate_card",
  });
  return { card: toGeneratedCard(repo, raw), endUserTool: raw.endUserTool };
}

/** Reads a public repo (README, root files, manifests, licence) and drafts a Polish card. */
export async function generateProjectCard(
  repoFullName: string,
  accessToken?: string,
): Promise<GeneratedProjectCard> {
  const repo = await inspectPublicRepo(repoFullName, accessToken ?? process.env.GITHUB_TOKEN);
  return (await cardFromMaterial(repo)).card;
}
