# Abandoned Projects — Product Specification (`docs/spec.md`)

> **Event:** BIT Festival 2026 (Gliwice), category _Klasyczna_  
> **Theme:** „Nie marnuj — podaj dalej"  
> **Repo + Presentation Deadline:** Tomorrow 11:30 | **Pitch (7 min):** Tomorrow 11:45  
> **UI Language:** Polish (`lang="pl"`) everywhere  
> **Status:** Approved by CEO (Checkpoint 1 complete)
> **Delivery:** Checkpoint 2 approved. Import, publication and catalogue (Wave 1) run alongside matching, requests/email, Needs Board and inbox (Wave 2). Release each ticket when its own blockers merge: contract-only work can start now; pages requiring shared components wait for them, and E2E waits for the features it exercises.

---

## 1. Problem & Theme Fit

Every developer, student, and hackathon participant has a **"repository graveyard"** (_cmentarzysko repozytoriów_): dozens of 70–90% working web apps, university projects, and hackathon prototypes abandoned because the author ran out of time or never found real users.

At the same time, everyday people, micro-businesses, and local NGOs (e.g. a beauty-salon owner, a local sports club, a neighborhood initiative) need simple digital tools and cannot afford custom software or complex paid SaaS.

**How Abandoned Projects answers „Nie marnuj — podaj dalej":**

- **Nie marnuj:** Abandoned code and hundreds of hours of engineering effort come back to life instead of rotting in forgotten GitHub repos.
- **Podaj dalej:** An author passes a project on for free in one of three clear modes: **„Weź i używaj"** (take and use), **„Szukam współautora"** (co-develop together), or **„Oddam w opiekę"** (hand over maintenance).

**Differentiator vs. existing platforms:**

- _SideProjectors_ and _Flippa_ sell projects for money to developers and investors.
- _GitHub Explore_ requires technical keywords and reading raw repos.
- **Abandoned Projects** connects **anyone** (including non-technical people) with a real need to a ready, free solution using **plain-language Polish AI matching** that explains what each project already does and what is still missing.

---

## 2. Users (Both Sides)

### Side A — Seeker (_Osoba z potrzebą_)

- **Persona:** Anna, owner of a small local beauty salon (non-technical). Also covers NGO coordinators, teachers, local community organizers, small-business owners.
- **Goal:** Describe a real-world problem in plain Polish (no tech jargon), quickly see 3–5 matching projects with an honest breakdown of what already works vs. what is missing, and send a request to use, co-develop, or take over the project — or publish the unmet need to the public board.
- **Friction constraint:** Must **not** need a GitHub account to search, browse, submit a request, or post a need.

### Side B — Author (_Autor projektu_)

- **Persona:** Marek, CS student / developer with 10+ unfinished GitHub repos from classes, hackathons, and side projects.
- **Goal:** Connect GitHub once, pick an abandoned repo, and get a polished Polish project card + ready LinkedIn post in **< 15 seconds** without manual copywriting. Choose licence & handover mode, receive structured requests (in-app inbox + email), browse the public Needs Board to answer **„Mam rozwiązanie"**, and showcase projects as shareable experience cards.

---

## 3. The ONE Main Demo Journey (3 min live demo)

Target: runs end-to-end on the deployed production URL within **3 minutes** (backed up by a pre-recorded video).

| Step                                        | Time             | Actor                | Exact Flow on Screen (Polish UI)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------- | ---------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0. Hook**                                 | 0:00–0:20 (20 s) | Presenter            | Open Abandoned Projects landing page. Frame the problem: _"Każdy programista ma cmentarzysko repozytoriów"_ — working code wasted while real people need simple tools.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **1. Plain-language AI matching → Request** | 0:20–1:20 (60 s) | Seeker (Salon owner) | On the home/matching screen, type a plain-Polish need: _"Prowadzę mały salon kosmetyczny, potrzebuję prostego kalendarza rezerwacji wizyt i kartoteki klientek z historią zabiegów."_<br>• AI returns 3–5 ranked projects; the seeded beauty-salon project (**#1**) appears first.<br>• Card displays plain-language summary, **„Co już ma"** (e.g. kalendarz rezerwacji, kartoteka klientek) and **„Czego brakuje"** (e.g. przypomnienia SMS, płatności online).<br>• Seeker opens the project page, clicks **„Rozwijaj wspólnie"** (Co-develop), enters name, email, short message, checks the consent box (_„Zgadzam się na przekazanie mojego e-maila autorowi projektu"_), and submits.<br>• Confirmation banner shown. _(In Q&A or brief secondary clip: entering an unmatched niche query honestly displays „Brak dobrego dopasowania" and publishes to **„Tablica potrzeb"** in one click.)_ |
| **2. GitHub Repo Import → AI Card**         | 1:20–2:05 (45 s) | Author (Developer)   | Author signs in via **„Zaloguj się przez GitHub"** (or already signed in on demo browser profile).<br>• Opens **„Dodaj projekt z GitHuba"**, selects a repository from the fetched list.<br>• Server-side Gemini reads repo metadata + README and generates the Polish project card in **< 15 s** (plain-language description, tags, tech stack, readiness level, what works / what's missing, ready LinkedIn post text).<br>• Author selects licence (e.g. MIT) and handover mode (**„Weź i używaj"** / **„Szukam współautora"** / **„Oddam w opiekę"**), clicks **„Opublikuj projekt"**.                                                                                                                                                                                                                                                                                                           |
| **3. Request Inbox + LinkedIn Card**        | 2:05–2:25 (20 s) | Author               | Author opens **„Skrzynka zapytań"** (in-app inbox), sees the salon owner's „Rozwijaj wspólnie" request (with email notification indicator).<br>• Opens the public project / experience card, clicks **„Kopiuj post na LinkedIn"** to copy the ready LinkedIn post text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **4. Slogan & Differentiator Close**        | 2:25–2:40 (15 s) | Presenter            | Tie directly to **„Nie marnuj — podaj dalej"** and one-sentence differentiator vs. SideProjectors/Flippa (free, plain-language AI matching for _everyone_, not paid sales for investors).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

---

## 4. Scope: Must-Have vs. Nice-to-Have vs. Out of Scope

### Must-Have (MVP)

| ID       | Feature                                                  | Summary                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MH-1** | **GitHub OAuth & Session Auth**                          | Authors sign in via GitHub OAuth (token kept server-side, encrypted/secured in DB/session, never exposed to browser). Seekers browse, match, request, and post needs without logging in.                                                                                                                                                                                                                                                 |
| **MH-2** | **GitHub Repo Import + AI Project Card (< 15 s)**        | Fetch author's GitHub repos; server-side Gemini (Vertex AI) generates Polish project card (plain-language description, tags, stack, readiness badge, what works/missing, LinkedIn post text) + pgvector embedding. Author picks licence and handover mode before publishing.                                                                                                                                                             |
| **MH-3** | **Project Catalogue & Public Project / Experience Card** | Browsable catalogue with tag, mode, and readiness filters. Public shareable project URL (`/projekty/[slug]`) acting as an author experience card with full metadata, GitHub link, action CTAs, and one-click copy LinkedIn post text.                                                                                                                                                                                                    |
| **MH-4** | **Plain-Language AI Matching + Gap Analysis**            | Natural-language Polish query embedded via pgvector + reranked/explained by Gemini. Returns 3–5 matches with **„Co już ma"** and **„Czego brakuje"**. Below relevance threshold, honestly states no good match and offers 1-click publish to the Needs Board.                                                                                                                                                                            |
| **MH-5** | **Requests to Author (In-App Inbox + Email)**            | Seeker picks action (**„Użyj"** / **„Rozwijaj wspólnie"** / **„Przejmij opiekę"**), submits name, email, message, and required consent checkbox. Protected by anti-spam (honeypot + IP rate limit + server-side validation). Email is visible **only** to the project author (never on public pages). Stored in DB, visible in author's **„Skrzynka zapytań"** with status management, and triggers an email notification to the author. |
| **MH-6** | **Public Needs Board („Tablica potrzeb")**               | Public list of unmet needs (submitted directly or transferred from a no-match search). Protected by anti-spam (honeypot + IP rate limit + server-side validation). Public board displays **text only** (never exposes submitter email). Authenticated authors can respond **„Mam rozwiązanie"** by linking an existing Abandoned Projects project or GitHub repo + short note.                                                           |
| **MH-7** | **Polish UI, Accessibility & Design System**             | 100% Polish copy, cohesive design system (`design.md` + Figma alignment), full keyboard navigation, skip-to-content link, visible focus rings, **high-contrast mode toggle**, **larger-font toggle**, alt texts, explicit `<label>`s, ARIA live regions.                                                                                                                                                                                 |
| **MH-8** | **Server-Side AI Abstraction & Deterministic Mock**      | Provider abstraction: Vertex AI (Google Gemini) in deployed environments; deterministic mock provider (embeddings + card gen + matching) in CI/E2E with zero external secrets required.                                                                                                                                                                                                                                                  |

### Nice-to-Have (only after MVP is green & before code freeze)

- **NH-1:** Public Author Portfolio page (`/autor/[login]`) listing all experience cards by an author.
- **NH-2:** Email notification back to the seeker when an author clicks **„Mam rozwiązanie"** on the Needs Board.
- **NH-3:** Copyable Markdown badge for GitHub README (`Dostępne na Abandoned Projects`).
- **NH-4:** Extra catalogue filters (by licence or tech stack) and live impact counters on the homepage (saved projects / estimated hours recovered).
- **NH-5:** Author ability to edit or archive a published project card.

### Out of Scope (explicitly excluded)

- Real-time chat, messaging threads, or WebSockets
- Payments, donations, escrow, or paid listings
- User ratings, reviews, karma, or reputation scores
- Video uploads, screen-sharing, or video calls
- Custom email/password registration (GitHub OAuth for authors; frictionless contact form for seekers)
- Git code hosting, repo mirroring, or private repo code exposure (metadata + README only)

---

## 5. Acceptance Criteria per Must-Have

### MH-1 — GitHub OAuth & Session Auth

- [ ] Clicking „Zaloguj się przez GitHub" completes GitHub OAuth and redirects back to the app with an active server-verified session.
- [ ] GitHub access token is never sent to the browser (`client` bundle, HTML, or API JSON responses) and is stored encrypted at rest (or encrypted HTTP-only session).
- [ ] Unauthenticated users can search, view catalogue/projects, submit requests, and post to the Needs Board without being forced to sign in.
- [ ] Protected author routes (`/dodaj`, `/skrzynka`, responding on Needs Board) require authentication and prompt GitHub sign-in cleanly.

### MH-2 — GitHub Repo Import + AI Project Card

- [ ] Authenticated author sees their GitHub repositories (with search/filter by repo name) fetched via server-side GitHub API.
- [ ] Selecting a repo generates a complete Polish card (title, plain-Polish summary, 3–6 tags, tech stack, readiness level: _Prototyp / MVP / Gotowe do użycia_, „Co działa", „Czego brakuje", ready LinkedIn post) in **< 15 seconds** (p95 on deployed env).
- [ ] Author can review/edit generated fields, choose a licence (MIT, Apache-2.0, GPL-3.0, BSD-3, CC-BY-4.0, Inna/Brak) and a handover mode (**„Weź i używaj"** / **„Szukam współautora"** / **„Oddam w opiekę"**), and publish.
- [ ] On publish, the project and its pgvector embedding are persisted in PostgreSQL and immediately appear in the catalogue and AI matching results.

### MH-3 — Project Catalogue & Public Project / Experience Card

- [ ] `/projekty` displays all published projects with pagination/load-more and working filters by tag, handover mode, and readiness level.
- [ ] `/projekty/[slug]` renders a clean public experience card (no login required) with title, author handle/avatar, plain-language description, tags, stack, readiness, licence, handover mode, GitHub repo link, and action buttons matching/highlighting the project's handover mode.
- [ ] Author (and optionally visitor preview) sees the ready Polish **LinkedIn post text** with a working one-click **„Kopiuj post na LinkedIn"** button and accessible confirmation feedback („Skopiowano").

### MH-4 — Plain-Language AI Matching + Gap Analysis

- [ ] Submitting the salon demo query (_„Prowadzę mały salon kosmetyczny, potrzebuję prostego kalendarza rezerwacji wizyt i kartoteki klientek z historią zabiegów"_) returns 3–5 projects with the seeded beauty-salon project ranked **#1**.
- [ ] Each returned match displays an AI-generated Polish explanation split clearly into **„Co już ma"** and **„Czego brakuje"** relative to the user's query.
- [ ] Submitting an unmatched niche query (e.g. _„system do zarządzania pasieką z czujnikami temperatury w ulach"_) below the similarity threshold honestly returns an empty/no-match state (does **not** hallucinate irrelevant matches) with a 1-click CTA to publish the pre-filled text to **„Tablica potrzeb"**.
- [ ] Works deterministically in CI/E2E using the mock AI provider with no Vertex AI credentials.

### MH-5 — Requests to Author (In-App Inbox + Email)

- [ ] On a project page, a seeker can choose **„Użyj"**, **„Rozwijaj wspólnie"**, or **„Przejmij opiekę"**, fill name, email, message, and check the required consent checkbox (**„Zgadzam się na przekazanie mojego e-maila autorowi projektu"**), with client + server Zod validation.
- [ ] Anonymous request endpoint enforces anti-spam protections: hidden honeypot field (silently rejected or 400 when filled), per-IP rate limiting, and strict server-side validation.
- [ ] Requester's email is visible **only** to the authenticated project author (in `/skrzynka` and author-only API responses) and is **never** rendered on public pages or returned in public endpoints.
- [ ] Request is persisted and immediately visible in the project author's **„Skrzynka zapytań"** (`/skrzynka`) showing action type, project name, seeker contact, message, timestamp, and status (_Nowe / Zaakceptowane / Odrzucone_).
- [ ] Submitting a request triggers a server-side email notification to the author's email (using configured transactional provider in prod, or safe mock/log transport in CI/local without failing the request if email delivery is unavailable).

### MH-6 — Public Needs Board („Tablica potrzeb")

- [ ] `/potrzeby` lists open needs (newest first) showing **text only** (title, plain-language description, category/tag chips, date, and response count) — never exposing any submitter email or private contact info publicly.
- [ ] Anyone can post a new need directly (title, plain-language description) OR arrive pre-filled from a no-match AI search; submission enforces anti-spam protections (honeypot field + per-IP rate limit + strict server-side Zod validation).
- [ ] An authenticated author can click **„Mam rozwiązanie"** on a need, select one of their published Abandoned Projects projects (or provide a GitHub URL) + short message, and submit; the response appears on the need card/detail.

### MH-7 — Polish UI, Accessibility & Design System

- [ ] All user-facing text, labels, buttons, empty states, validation errors, and page titles are in natural Polish (`<html lang="pl">`).
- [ ] Full keyboard navigation (Tab/Shift+Tab/Enter/Escape) across header, search, cards, modals/dialogs, and forms, with a skip-to-content link and clearly visible focus rings (`focus-visible`).
- [ ] Persistent accessibility toolbar/controls in the header: **Wysoki kontrast** (high-contrast mode toggle) and **Większa czcionka** (larger font size toggle), persisted in `localStorage`.
- [ ] All images/icons have appropriate `alt` text or `aria-hidden="true"`, all form inputs have explicit `<label>` elements, and async AI states announce updates via `aria-live="polite"`.
- [ ] Automated E2E tests verify keyboard navigation, high-contrast toggle, font-size toggle, and absence of critical accessibility violations.

### MH-8 — Server-Side AI & Deployment Readiness

- [ ] Zero AI API keys or service-account secrets in client code or Git history (`gitleaks` clean).
- [ ] Production uses Google Gemini on Vertex AI (`AI_PROVIDER=vertex`); CI/E2E uses deterministic mock (`AI_PROVIDER=mock`) requiring zero external secrets.
- [ ] Deployed app connects to hosted Supabase PostgreSQL with `pgvector` enabled and Prisma migrations/schema synced.
- [ ] Full 3-minute demo script runs cleanly end-to-end on the deployed URL, and a backup demo video is recorded before 11:00 tomorrow.

---

## 6. Demo Data Needs (20–30 Seeded Projects)

Teammates will prepare realistic Polish demo data (imported via `pnpm seed`, idempotent, with pre-computed or auto-generated embeddings):

- **Total projects:** **20–30** varied abandoned/side projects across non-tech-friendly domains so search & browsing feel genuinely alive:
  - **Beauty & personal services (2 projects — critical for demo):**
    1. **#1 Demo Match — _SalonBook_ (or _WizytaBeauty_)**: Next.js / React + Postgres app with appointment booking calendar and basic client record cards (visit history, notes). Mode: _Szukam współautora_, Licence: _MIT_, Readiness: _MVP_. **Intentionally missing:** SMS reminders and online payments (so AI „Czego brakuje" is specific and convincing).
    2. **#2/#3 Partial Match — _Terminarz Studio_**: Simple calendar scheduler for small studios/hairdressers, **missing** client treatment history cards and service pricing lists.
  - **Local NGOs & volunteering (3–4 projects):** animal shelter adoption tracker, food-bank donation log, volunteer shift planner.
  - **Education & tutoring (3–4 projects):** private tutor lesson & billing sheet, flashcard quiz maker for teachers, school library book loan tracker.
  - **Small gastronomy & craft (3–4 projects):** bakery pre-order form, food-truck daily inventory tracker, handmade shop order board.
  - **Community, sports & events (4–5 projects):** amateur football league schedule, housing cooperative issue board, local board-game club loan list, wedding/event seating planner.
  - **Home, health & micro-business (5–8 projects):** simple Polish invoice generator, car repair garage job card, pet vet visit log, neighborhood tool-sharing catalogue, gym workout & client attendance tracker.
- **Seeded Needs Board items:** 4–5 realistic Polish needs (e.g. parish/community hall reservation board, scout troop gear inventory, local choir sheet-music archive) — with 1 already having an author response so the board looks active.
- **Demo Author Account & Repo:**
  - Demo GitHub account owning the primary salon project (so Anna's live request lands right in the presenter's inbox during Step 3!).
  - 1 small, clean public GitHub repository with a clear README ready for the live Step 2 import (< 15 s).
- **Backup Video:** 3-minute screen recording of the exact live demo flow on production, saved locally before 11:00 tomorrow.

---

## 7. Risks & Mitigations

| Risk                                                                  | Impact | Likelihood | Mitigation                                                                                                                                                                                                 |
| --------------------------------------------------------------------- | ------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vertex AI / Gemini latency > 15 s or quota error during live demo** | High   | Medium     | Truncate fetched README to ~4,000 chars; single structured JSON Gemini call for card generation; pre-embed all 20–30 seeded projects during `pnpm seed`; record backup demo video before 11:00.            |
| **pgvector embedding mismatch between mock and Vertex AI**            | Medium | Medium     | Lock vector dimension in Prisma/SQL (e.g. `vector(768)` for Vertex `text-embedding-004`) across both Vertex provider and deterministic mock provider; re-run seed embedding script on production DB.       |
| **GitHub OAuth callback or token issues on deployed URL**             | High   | Medium     | Verify OAuth app callback URL for both `localhost` and production URL on Day 1; keep a pre-authenticated demo browser profile ready before pitch.                                                          |
| **Email delivery blocked / lands in spam during demo**                | Medium | High       | Treat email sending as best-effort async/logged notification; primary visible confirmation in demo is the in-app **„Skrzynka zapytań"** + delivery status indicator so email hiccups never break the flow. |
| **Inconsistent Polish copy or broken a11y across parallel agent PRs** | Medium | Medium     | Enforce Polish UI copy & accessibility checklist in `AGENTS.md` and `design.md`; add automated Playwright checks for high-contrast, font-size, labels, and keyboard navigation.                            |
| **Scope creep in 24 h window**                                        | High   | High       | Strict MVP boundary; Nice-to-Have tickets only created if all MH-1..MH-8 pass E2E before freeze (~07:30–08:00 tomorrow).                                                                                   |
