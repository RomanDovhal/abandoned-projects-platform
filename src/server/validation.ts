import { z } from "zod";
import { LICENCE_FILTER_KEYS, normalizeSpdx, UNKNOWN_LICENCE } from "./licences";
import { normalizeHttpUrl, parseVideoUrl } from "./showcase";
import {
  AUDIENCE_SLUGS,
  CATEGORY_SLUGS,
  isAudienceSlug,
  isSubcategorySlug,
  MAX_AUDIENCES,
  MAX_PROJECT_SUBCATEGORIES,
  SUBCATEGORY_SLUGS,
} from "./taxonomy";

export const HANDOVER_MODES = ["USE", "CO_DEVELOP", "TAKE_OVER"] as const;
export const READINESS_LEVELS = ["PROTOTYPE", "MVP", "READY"] as const;
export const REQUEST_STATUSES = ["NEW", "ACCEPTED", "REJECTED"] as const;
export const NEED_STATUSES = ["OPEN", "RESOLVED", "CLOSED"] as const;
export const PROJECT_SOURCES = ["AUTHOR", "GITHUB"] as const;

export const handoverModeSchema = z.enum(HANDOVER_MODES);
export const readinessLevelSchema = z.enum(READINESS_LEVELS);
export const requestStatusSchema = z.enum(REQUEST_STATUSES);
export const needStatusSchema = z.enum(NEED_STATUSES);
export const projectSourceSchema = z.enum(PROJECT_SOURCES);
export const licenceFilterSchema = z.enum(LICENCE_FILTER_KEYS as [string, ...string[]]);

const uniqueSlugs = (values: string[]) => [...new Set(values)];

export const subcategoriesSchema = z
  .array(z.string().refine(isSubcategorySlug, "Wybierz kategorię z listy Abandoned Projects."))
  .transform(uniqueSlugs)
  .pipe(
    z
      .array(z.string())
      .min(1, "Wybierz co najmniej jedną kategorię.")
      .max(
        MAX_PROJECT_SUBCATEGORIES,
        `Wybierz maksymalnie ${MAX_PROJECT_SUBCATEGORIES} kategorie.`,
      ),
  );

export const audiencesSchema = z
  .array(z.string().refine(isAudienceSlug, "Wybierz odbiorców z listy Abandoned Projects."))
  .transform(uniqueSlugs)
  .pipe(
    z.array(z.string()).max(MAX_AUDIENCES, `Wybierz maksymalnie ${MAX_AUDIENCES} grupy odbiorców.`),
  );

/** SPDX id (normalised: "bsd-3" → "BSD-3-Clause"); empty or "Inna/Brak" → NOASSERTION. */
export const licenceSchema = z
  .string()
  .trim()
  .max(60)
  .transform((value) => normalizeSpdx(value));

export { UNKNOWN_LICENCE };

const githubRepoFullNameRegex = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export const generateCardRequestSchema = z.object({
  repoFullName: z
    .string()
    .trim()
    .regex(githubRepoFullNameRegex, "Podaj poprawną nazwę repozytorium (właściciel/nazwa)."),
});

const tagsSchema = z.array(z.string().trim().min(1).max(40)).max(8);

/** Optional YouTube / Vimeo / Loom link → canonical URL; "" or null clears it. */
export const videoUrlSchema = z
  .union([z.string().trim().max(500), z.null()])
  .transform((value, ctx) => {
    if (!value) return null;
    const video = parseVideoUrl(value);
    if (!video) {
      ctx.addIssue({
        code: "custom",
        message: "Wklej link do filmu z YouTube, Vimeo albo Loom.",
      });
      return z.NEVER;
    }
    return video.canonicalUrl;
  });

/** Optional live-demo link (http/https only); "" or null clears it. */
export const demoUrlSchema = z
  .union([z.string().trim().max(500), z.null()])
  .transform((value, ctx) => {
    if (!value) return null;
    const url = normalizeHttpUrl(value);
    if (!url) {
      ctx.addIssue({ code: "custom", message: "Podaj pełny adres demo, np. https://…" });
      return z.NEVER;
    }
    return url;
  });

export const descriptionSchema = z
  .string()
  .trim()
  .max(5000, "Opis może mieć maksymalnie 5000 znaków.");

export const requirementsSchema = z
  .array(z.string().trim().min(2).max(200))
  .max(10, "Wymień maksymalnie 10 wymagań.");

/** Fields an author can edit after publishing (no defaults: omitted fields stay unchanged). */
const editableProjectShape = {
  title: z.string().trim().min(3, "Tytuł projektu jest za krótki.").max(120),
  summary: z
    .string()
    .trim()
    .min(20, "Opis projektu powinien mieć co najmniej 20 znaków.")
    .max(1500),
  description: descriptionSchema,
  requirements: requirementsSchema,
  videoUrl: videoUrlSchema,
  demoUrl: demoUrlSchema,
  tags: tagsSchema,
  subcategories: subcategoriesSchema,
  audiences: audiencesSchema,
  stack: z.array(z.string().trim().min(1).max(40)).min(1, "Podaj użyte technologie.").max(12),
  readiness: readinessLevelSchema,
  licence: licenceSchema,
  mode: handoverModeSchema,
  whatWorks: z.array(z.string().trim().min(2).max(200)).min(1).max(10),
  whatMissing: z.array(z.string().trim().min(2).max(200)).min(1).max(10),
  linkedinText: z.string().trim().min(20).max(2000),
  published: z.boolean(),
};

export const createProjectSchema = z.object({
  ...editableProjectShape,
  repoFullName: z
    .string()
    .trim()
    .regex(githubRepoFullNameRegex, "Nieprawidłowa nazwa repozytorium GitHub."),
  repoUrl: z.url("Podaj poprawny adres URL repozytorium."),
  tags: tagsSchema.optional().default([]),
  audiences: audiencesSchema.optional().default([]),
  description: descriptionSchema.optional().default(""),
  requirements: requirementsSchema.optional().default([]),
  videoUrl: videoUrlSchema.optional().default(null),
  demoUrl: demoUrlSchema.optional().default(null),
  // Older clients publish immediately; the import wizard saves a draft first.
  published: z.boolean().optional().default(true),
});

export const updateProjectSchema = z
  .object(editableProjectShape)
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Brak zmian do zapisania.");

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const updateMediaSchema = z
  .object({
    alt: z.string().trim().min(3, "Opisz zdjęcie w kilku słowach.").max(200).optional(),
    makeCover: z.literal(true).optional(),
    move: z.enum(["up", "down"]).optional(),
  })
  .refine((data) => data.alt !== undefined || data.makeCover || data.move, "Brak zmian.");

export const mediaAltSchema = z
  .string()
  .trim()
  .min(3, "Opisz zdjęcie w kilku słowach — to pomaga osobom niewidomym.")
  .max(200);

export const matchRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(10, "Opisz swoją potrzebę nieco dokładniej (min. 10 znaków).")
    .max(1000, "Opis potrzeby może mieć maksymalnie 1000 znaków."),
  filters: z
    .object({
      category: z
        .enum(CATEGORY_SLUGS as [string, ...string[]])
        .optional()
        .catch(undefined),
      audience: z
        .enum(AUDIENCE_SLUGS as [string, ...string[]])
        .optional()
        .catch(undefined),
      licence: licenceFilterSchema.optional().catch(undefined),
    })
    .optional()
    .default({}),
});

export const createRequestSchema = z.object({
  projectId: z.string().trim().min(1, "Brak identyfikatora projektu."),
  requesterName: z.string().trim().min(2, "Podaj swoje imię.").max(100),
  requesterEmail: z.email("Podaj poprawny adres e-mail."),
  action: handoverModeSchema,
  message: z
    .string()
    .trim()
    .min(10, "Wiadomość powinna mieć co najmniej 10 znaków.")
    .max(2000, "Wiadomość jest za długa."),
  consent: z.literal(true, {
    message: "Musisz wyrazić zgodę na przekazanie adresu e-mail autorowi projektu.",
  }),
  website: z.string().optional(),
});

export const updateRequestStatusSchema = z.object({
  status: requestStatusSchema,
});

export const createNeedSchema = z.object({
  title: z.string().trim().min(5, "Tytuł potrzeby powinien mieć co najmniej 5 znaków.").max(140),
  description: z
    .string()
    .trim()
    .min(15, "Opisz potrzebę dokładniej (min. 15 znaków).")
    .max(2000, "Opis potrzeby jest za długi."),
  tags: z.array(z.string().trim().min(1).max(40)).max(6).optional().default([]),
  subcategories: z
    .array(z.string().refine(isSubcategorySlug, "Wybierz kategorię z listy Abandoned Projects."))
    .max(MAX_PROJECT_SUBCATEGORIES)
    .transform(uniqueSlugs)
    .optional(),
  audiences: z
    .array(z.string().refine(isAudienceSlug, "Wybierz odbiorców z listy Abandoned Projects."))
    .max(MAX_AUDIENCES)
    .transform(uniqueSlugs)
    .optional(),
  contactEmail: z
    .union([z.email("Podaj poprawny adres e-mail."), z.literal("")])
    .optional()
    .transform((value) => (value ? value : undefined)),
  website: z.string().optional(),
});

export const createNeedResponseSchema = z
  .object({
    projectId: z.string().trim().min(1).optional(),
    repoUrl: z.url("Podaj poprawny adres URL repozytorium GitHub.").optional(),
    message: z
      .string()
      .trim()
      .min(10, "Dodaj krótką wiadomość (min. 10 znaków).")
      .max(1000, "Wiadomość może mieć maksymalnie 1000 znaków."),
  })
  .refine((data) => Boolean(data.projectId || data.repoUrl), {
    message: "Wybierz opublikowany projekt lub podaj link do repozytorium GitHub.",
    path: ["projectId"],
  });

const optionalQueryString = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((value) => (value ? value : undefined));

export const PROJECTS_DEFAULT_LIMIT = 12;
export const PROJECTS_MAX_LIMIT = 50;

/** Query-string filters for the public catalogue (`GET /api/projects`, `/projekty`). Invalid values are dropped. */
const enumOrUndefined = (values: readonly string[]) =>
  z
    .enum(values as [string, ...string[]])
    .optional()
    .catch(undefined);

export const projectListQuerySchema = z.object({
  tag: optionalQueryString,
  q: optionalQueryString,
  category: enumOrUndefined(CATEGORY_SLUGS),
  subcategory: enumOrUndefined(SUBCATEGORY_SLUGS),
  audience: enumOrUndefined(AUDIENCE_SLUGS),
  licence: licenceFilterSchema.optional().catch(undefined),
  source: projectSourceSchema.optional().catch(undefined),
  mode: handoverModeSchema.optional().catch(undefined),
  readiness: readinessLevelSchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PROJECTS_MAX_LIMIT)
    .catch(PROJECTS_DEFAULT_LIMIT)
    .default(PROJECTS_DEFAULT_LIMIT),
});

export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;

export const needListQuerySchema = z.object({
  tag: optionalQueryString,
  category: enumOrUndefined(CATEGORY_SLUGS),
  audience: enumOrUndefined(AUDIENCE_SLUGS),
});

export type NeedListQuery = z.infer<typeof needListQuerySchema>;

export const inboxQuerySchema = z.object({
  status: requestStatusSchema.optional().catch(undefined),
});

export function slugify(input: string): string {
  const polishMap: Record<string, string> = {
    ą: "a",
    ć: "c",
    ę: "e",
    ł: "l",
    ń: "n",
    ó: "o",
    ś: "s",
    ź: "z",
    ż: "z",
  };
  return input
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (char) => polishMap[char] ?? char)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/** Seeker assistant chat — the browser sends the whole (short) conversation each turn. */
export const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z
          .string()
          .trim()
          .min(1, "Wiadomość nie może być pusta.")
          .max(2000, "Wiadomość może mieć maksymalnie 2000 znaków."),
      }),
    )
    .min(1)
    .max(24, "Rozmowa jest za długa — zacznij nową.")
    .refine((messages) => messages.at(-1)?.role === "user", {
      message: "Ostatnia wiadomość musi pochodzić od użytkownika.",
    }),
  website: z.string().optional(),
});
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
