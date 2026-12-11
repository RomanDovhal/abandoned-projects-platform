# AGENTS.md — Abandoned Projects

Guidelines for humans and AI coding agents working in this repository.

## 1. Product

Abandoned Projects (_„Nie marnuj — podaj dalej"_) connects developers' abandoned GitHub repositories with everyday people, micro-businesses and local NGOs who need simple digital tools for free. Seekers describe their problem in plain Polish without logging in and receive AI-ranked matches with **„Co już ma"** and **„Czego brakuje"** breakdowns. Authors sign in with GitHub and publish AI-generated Polish project cards in seconds.

## 2. Stack & Commands

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5 (`strict: true`)
- **Styling & UI**: Tailwind CSS 4 + shadcn/ui primitives (`src/components/ui/`), theme tokens in `src/styles/globals.css`
- **Database**: PostgreSQL (Supabase) + `pgvector` (`vector(768)` HNSW) + Prisma 6 (`prisma/schema.prisma`)
- **Auth**: Auth.js (NextAuth v5) with GitHub OAuth for authors only (`src/server/auth.ts`); seekers use the app without login
- **AI & Integrations**: Server-side AI interface (`src/server/ai/`, `vertex` via `@google/genai` or deterministic `mock`), GitHub REST reader (`src/server/github/`), Resend email with log fallback (`src/server/email/`), Zod 4 validation (`src/server/validation.ts`)
- **API Contract**: OpenAPI 3.1 (`openapi/api.yaml`) -> generated types (`openapi/generated/api.d.ts`, imported as `@/types/api`)
- **Testing & Tooling**: Vitest (unit), Playwright (E2E), `pnpm` 10

Commands (from `package.json`):

- `pnpm install` — install dependencies
- `pnpm dev` — start local dev server
- `pnpm build` — production Next.js build
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint + Prettier check (run `pnpm format` to fix formatting)
- `pnpm test` / `pnpm test:coverage` — Vitest unit tests
- `pnpm e2e` — Playwright E2E suite (desktop + mobile Chromium)
- `pnpm seed` — idempotently seed demo data from `prisma/seed/projects.json`
- `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:push` — Prisma client & migrations
- `pnpm api:types` — regenerate `openapi/generated/api.d.ts` from `openapi/api.yaml`

## 3. Repository Map

| Path                                    | Contents                                                             |
| --------------------------------------- | -------------------------------------------------------------------- |
| `src/server/**`, `src/app/api/**`       | Domain logic, AI providers, GitHub client, email, API route handlers |
| `prisma/**`, `openapi/**`               | Database schema, migrations, seed data and the REST API contract     |
| `src/app/(pages)/**`, `src/features/**` | Pages, feature modules and centralized Polish copy (`i18n/pl.ts`)    |
| `src/components/**`, `src/styles/**`    | shadcn/ui primitives, accessible layout, theme tokens                |
| `tests/unit/**`, `tests/e2e/**`         | Vitest unit tests and Playwright E2E tests                           |
| `.github/**`, root configs              | CI workflow and Next.js / TypeScript / ESLint / Vitest configuration |

See `docs/architecture.md` for the component diagram and API map.

## 4. Engineering Rules

- **Contract first**: `openapi/api.yaml` and `prisma/schema.prisma` are the source of truth. Import API types from `@/types/api`; never duplicate them by hand.
- **Tests with logic**: every change to business logic (`src/server/**`, `src/features/**`) comes with unit tests under `tests/unit/`. CI enforces this on pull requests.
- **Polish UI & accessibility**: all user-facing copy is natural Polish (`lang="pl"`) kept in `src/features/i18n/pl.ts`; use shadcn/ui components; preserve keyboard navigation, labels, focus rings and the high-contrast and large-font toggles.
- **Security & privacy**: never expose GitHub OAuth tokens or requester/need emails to the browser or public endpoints. Anonymous `POST` routes use `enforceAnonymousGuard` (honeypot + IP rate limit) and Zod validation.
- **Secrets**: never commit secrets, keys, tokens or `.env*` files (only `.env.example`).
- **Small changes**: keep pull requests focused and small; explain any new dependency in the PR description.

## 5. Definition of Done

1. `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm e2e` pass locally and in CI (`build`, `lint`, `unit`, `e2e`, `gitleaks`, `audit`, `semgrep`).
2. Business logic changes include unit tests that fail without the change.
3. UI changes keep the E2E accessibility checks green.

## 6. Not Allowed

- Disabling or skipping tests, type checks or lint rules to make CI pass.
- Force-pushing to `main`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
