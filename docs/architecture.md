# Abandoned Projects — System Architecture (`docs/architecture.md`)

> **Product Spec:** `docs/spec.md` | **Decision Log:** `docs/decisions.md`  
> **UI Language:** Polish (`<html lang="pl">`, centralized copy in `src/features/i18n/pl.ts`)

---

## 1. High-Level Components

```text
Browser (Polish UI, PWA, A11y controls)
  ├── Public pages: /, /projekty, /projekty/[slug], /potrzeby  (no login required)
  └── Author pages: /dodaj, /skrzynka                           (GitHub OAuth via Auth.js v5)
        │
        ▼
Next.js 16 App Router (Server Components + Route Handlers under src/app/api/**)
  ├── Auth Layer          src/server/auth.ts             (Auth.js v5 + PrismaAdapter; server-only GitHub token)
  ├── AI Layer            src/server/ai/*                (AiProvider: Vertex AI Gemini | deterministic mock)
  ├── GitHub Reader       src/server/github/client.ts    (GitHub REST API: author repos + README/tree/manifests)
  ├── Email Layer         src/server/email/index.ts      (Resend provider with safe log fallback when unconfigured)
  ├── Anti-Spam Guard     src/server/security/anti-spam.ts (honeypot + per-IP rate limiter)
  ├── Validation          src/server/validation.ts       (shared Zod 4 schemas for server & client)
  └── Data Access         src/server/db.ts               (Prisma 6 + pgvector raw SQL helper)
        │
        ▼
PostgreSQL (Supabase in prod / pgvector/pgvector:pg16 in CI)
  └── pgvector extension (`vector(768)` + HNSW cosine indexes on Project & Need)
```

---

## 2. Data Model (`prisma/schema.prisma`)

- **Auth.js tables**: `User` (adds `githubLogin`), `Account` (stores server-side GitHub `access_token`), `Session`, `VerificationToken`.
- **`Project`**:
  - Identity & source: `id`, `slug` (unique), `ownerId` -> `User`, `repoUrl`, `repoFullName`, `published`.
  - Card metadata: `title`, `summary`, `tags[]`, `stack[]`, `readiness` (`PROTOTYPE | MVP | READY`), `licence`, `mode` (`USE | CO_DEVELOP | TAKE_OVER`), `whatWorks[]`, `whatMissing[]`, `linkedinText`.
  - Semantic search: `embedding vector(768)` indexed with HNSW (`vector_cosine_ops`).
- **`Request`** (Seeker -> Author):
  - `id`, `projectId` -> `Project`, `requesterName`, `requesterEmail` _(private, author-only)_, `action` (`USE | CO_DEVELOP | TAKE_OVER`), `message`, `consent` (`true` enforced), `status` (`NEW | ACCEPTED | REJECTED`), `emailNotificationSent`.
- **`Need`** (Public Needs Board):
  - `id`, `title`, `description`, `tags[]`, `status` (`OPEN | RESOLVED | CLOSED`), `contactEmail?` _(private, never exposed publicly)_, `embedding vector(768)` (HNSW indexed).
- **`NeedResponse`** (_„Mam rozwiązanie"_):
  - `id`, `needId` -> `Need`, `authorId` -> `User`, optional `projectId` -> `Project`, optional `repoUrl`, `message`.

Database connections use `DATABASE_URL` (pooled/pgbouncer runtime) and `DIRECT_URL` (direct connection for `prisma migrate deploy`).

---

## 3. API Surface (`openapi/api.yaml`)

Types are generated via `pnpm api:types` into `openapi/generated/api.d.ts` (path alias `@/types/api`).

| Method & Path                      | Auth                  | Purpose                                                                                        |
| ---------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /api/health`                  | Public                | Liveness/DB/AI-provider status                                                                 |
| `GET /api/auth/[...nextauth]`      | Auth.js               | GitHub OAuth sign-in, callback, sign-out                                                       |
| `GET /api/repos`                   | Author                | List authenticated author's public GitHub repos (`?q=`)                                        |
| `POST /api/projects/generate-card` | Author                | Read repo README/tree/manifests + AI generate Polish card draft                                |
| `GET /api/projects`                | Public                | Catalogue with `?tag`, `?mode`, `?readiness`, `?q`, `?page`, `?limit`                          |
| `POST /api/projects`               | Author                | Publish project card & persist `pgvector` embedding                                            |
| `GET /api/projects/{slug}`         | Public                | Experience card detail (includes `linkedinText`, no private emails)                            |
| `POST /api/match`                  | Public (rate-limited) | Plain-Polish AI matching (`pgvector` + gap analysis `coJuzMa`/`czegoBrakuje`, honest no-match) |
| `POST /api/requests`               | Public (anti-spam)    | Submit request with mandatory consent + best-effort author email                               |
| `GET /api/inbox`                   | Author                | List seeker requests for author's own projects (`?status=`)                                    |
| `PATCH /api/inbox/{id}`            | Author                | Update request status (`NEW                                                                    | ACCEPTED | REJECTED`) |
| `GET /api/needs`                   | Public                | List open needs (text & responses only — zero email exposure)                                  |
| `POST /api/needs`                  | Public (anti-spam)    | Publish unmet need (standalone or from no-match search)                                        |
| `POST /api/needs/{id}/responses`   | Author                | Submit „Mam rozwiązanie” linking a project or GitHub repo                                      |

---

## 4. Folder Map & Zone Ownership

Aligned 1:1 with `hackathon-infra/config/team.yaml`:

| Path                                    | Zone          | Contents                                                                                         |
| --------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------ |
| `src/server/**`                         | `backend`     | DB, Auth.js, AI (`vertex`/`mock`), GitHub reader, Resend email, anti-spam, Zod schemas           |
| `src/app/api/**`                        | `backend`     | Next.js API Route Handlers implementing `openapi/api.yaml`                                       |
| `prisma/**`                             | `backend`     | `schema.prisma`, SQL migrations (`pgvector`), `seed.ts`, `seed/projects.json`                    |
| `openapi/**`                            | `backend`     | `api.yaml` + generated `generated/api.d.ts` (`@/types/api`)                                      |
| `tests/unit/server/**`                  | `backend`     | Vitest unit tests for server logic                                                               |
| `src/app/(pages)/**`                    | `frontend-a`  | Pages: `/` (match/home), `/projekty`, `/projekty/[slug]`, `/dodaj`, `/skrzynka`, `/potrzeby`     |
| `src/features/**`                       | `frontend-a`  | Feature modules, forms, hooks, and centralized Polish copy (`src/features/i18n/pl.ts`)           |
| `tests/unit/features/**`                | `frontend-a`  | Vitest unit tests for feature logic                                                              |
| `src/components/**`                     | `frontend-b`  | shadcn/ui primitives (`ui/`), accessible `AppShell` & `AccessibilityControls` (`layout/`)        |
| `src/styles/**`                         | `frontend-b`  | Tailwind CSS 4 theme tokens, high-contrast & large-font rules, focus-visible styles              |
| `public/**`                             | `frontend-b`  | PWA `manifest.webmanifest`, app icons, static assets                                             |
| `design.md`                             | `frontend-b`  | Visual tokens, typography, component map, key screen wireframes (owned by Designer / frontend-b) |
| `tests/e2e/**`, `playwright.config.ts`  | `qa`          | Playwright desktop & mobile E2E smoke + demo journey tests                                       |
| Root configs, `.github/**`, `README.md` | `integration` | `package.json`, lockfile, CI workflow, Next/TS/ESLint/Vitest configs                             |

---

## 5. Key Architectural Decisions (One-Line Reasons)

- **Next.js 16 App Router monolith + TypeScript strict**: Single deployable repo with shared validation and zero cross-service latency.
- **Prisma 6 + raw SQL `vector(768)` + HNSW**: Standard Prisma migrations plus native Supabase `pgvector` cosine search in one database.
- **`DATABASE_URL` (pooled) + `DIRECT_URL` (direct)**: Required for Supabase PgBouncer runtime stability alongside reliable Prisma migrations.
- **Vertex AI (`gemini-2.5-flash` + `gemini-embedding-001` at 768 dims) behind `AiProvider`**: Fast structured Polish JSON and multilingual embeddings within pgvector's 2000-dim HNSW limit, swappable via `AI_PROVIDER=mock` for secret-free CI/E2E.
- **Auth.js v5 database sessions + GitHub OAuth for authors only**: Keeps GitHub tokens strictly server-side while keeping seeker flows zero-friction (D-02).
- **Resend behind `EmailProvider` with log fallback**: Sends real notifications in prod without failing requests or requiring secrets in CI/local.
- **Centralized Polish strings in `src/features/i18n/pl.ts` and generated types in `openapi/generated/api.d.ts`**: Eliminates hard-coded copy and hand-duplicated types while staying strictly inside `team.yaml` zone globs.
- **Accessibility & PWA built into `AppShell` + `globals.css`**: Guarantees `<html lang="pl">`, skip link, keyboard focus rings, persistent high-contrast/large-font toggles, and phone installability from commit 1.
