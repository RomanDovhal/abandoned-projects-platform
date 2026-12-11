# AGENTS.md — Abandoned Projects

## 1. Product

Abandoned Projects (_„Nie marnuj — podaj dalej"_) connects developers' abandoned GitHub repositories with everyday people, micro-businesses, and local NGOs who need simple digital tools for free. Seekers describe their problem in plain Polish without logging in and receive AI-ranked project matches with **„Co już ma"** and **„Czego brakuje"** breakdowns, while authors sign in with GitHub to publish AI-generated Polish project cards in under 15 seconds.

## 2. Stack & Commands

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5 (`strict: true`)
- **Styling & UI**: Tailwind CSS 4 + shadcn/ui primitives (`src/components/ui/`), themed via `design.md`
- **Database**: PostgreSQL (Supabase) + `pgvector` (`vector(768)` HNSW) + Prisma 6 (`prisma/schema.prisma`)
- **Auth**: Auth.js (NextAuth v5) with GitHub OAuth for authors only (`src/server/auth.ts`); seekers use the app without login
- **AI & Integrations**: Server-side AI interface (`src/server/ai/`, `vertex` via `@google/genai` or deterministic `mock`), GitHub REST reader (`src/server/github/`), Resend email with log fallback (`src/server/email/`), Zod 4 validation (`src/server/validation.ts`)
- **API Contract**: OpenAPI 3.1 (`openapi/api.yaml`) -> generated types (`openapi/generated/api.d.ts`, imported as `@/types/api`)
- **Testing & Tooling**: Vitest 5 (unit), Playwright (E2E), `pnpm` 10

Commands (from `package.json`):

- `pnpm install` — install dependencies
- `pnpm dev` — start local dev server
- `pnpm build` — production Next.js build
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint + Prettier check (no auto-fix; run `pnpm format` locally)
- `pnpm test` / `pnpm test:coverage` — run Vitest unit tests
- `pnpm e2e` — run Playwright E2E suite (desktop + mobile Chromium)
- `pnpm seed` — idempotently seed demo data from `prisma/seed/projects.json`
- `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:push` — Prisma client & migrations
- `pnpm api:types` — regenerate `openapi/generated/api.d.ts` from `openapi/api.yaml`

## 3. Repository Map (Zones)

Edit **only** files inside your assigned zone (exact match with `hackathon-infra/config/team.yaml`). Need a change outside your zone? Open a follow-up ticket instead.

| Zone          | Allowed Paths                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| `integration` | `package.json`, `pnpm-lock.yaml`, `.github/**`, `config/**`, `docker/**`, `scripts/**`, `*.config.*`, `README.md` |
| `backend`     | `src/server/**`, `src/app/api/**`, `prisma/**`, `openapi/**`, `tests/unit/server/**`                              |
| `frontend-a`  | `src/app/(pages)/**`, `src/features/**`, `tests/unit/features/**`                                                 |
| `frontend-b`  | `src/components/**`, `src/styles/**`, `public/**`, `design.md`                                                    |
| `qa`          | `tests/e2e/**`, `playwright.config.*`                                                                             |

Key shared locations (read-only across zones, edit only in owning zone):

- Polish UI copy: `src/features/i18n/pl.ts` (`frontend-a`)
- Generated OpenAPI types: `openapi/generated/api.d.ts` via `@/types/api` (`backend`)
- Shared Zod schemas: `src/server/validation.ts` (`backend`)
- shadcn/ui primitives & `cn`: `src/components/ui/**` (`frontend-b`)

On-demand roles (`designer`, `security`, `pitch-docs`) run when scheduled by the brain.

## 4. Work Rules

- One ticket, one branch named `t<issue-number>-<slug>`, one pull request (`Closes #N`).
- Keep PRs small (~300 changed lines max). Ask the PM to split larger work.
- Open a draft PR early and push small, atomic commits often.
- **Contract first**: `openapi/api.yaml` and `prisma/schema.prisma` are the source of truth. Import API types from `@/types/api`; never duplicate them by hand.
- Every change with business logic (`src/server/**`, `src/features/**`) must include unit tests under `tests/unit/`.
- **Polish UI & Accessibility**: All user-facing UI copy must be in natural Polish (`lang="pl"`) stored in `src/features/i18n/pl.ts`; follow `design.md` tokens and shadcn/ui components; preserve keyboard nav, labels, focus rings, high-contrast and large-font toggles.
- **Security & Privacy (D-02)**: Never leak GitHub OAuth tokens or requester/need emails to the browser or public endpoints. Anonymous `POST` routes must use `enforceAnonymousGuard` (honeypot + IP rate limit) and Zod validation.
- Never commit secrets, keys, tokens, or `.env*` files (only `.env.example`).

## 5. Definition of Done

A PR is ready for auto-merge only when:

1. It implements one ticket (`Closes #N`), stays within ~300 lines, and touches only the worker's zone.
2. All CI checks (`build`, `lint`, `unit`, `e2e`, `gitleaks`, `audit`, `semgrep`) and cross-provider `agent-review` status are green.
3. Business logic changes include unit tests that fail without the change.
4. PR description summarizes what changed, how it was tested, and any follow-ups; UI PRs have clean E2E screenshots.

## 6. When Stuck

After **two** failed attempts on the same problem, stop looping and post a short comment on the GitHub issue explaining what failed, what you tried, and what is blocking you.

## 7. Forbidden

- Disabling or skipping tests, type checks, or lint rules to make CI pass.
- Editing `.github/**` or CI workflows from any zone other than `integration`.
- Force-pushing to `main` or committing directly to `main`.
- Adding dependencies without explaining why in the PR description.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
