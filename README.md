# Abandoned Projects Platform

**Give abandoned code a second life.** A platform that connects forgotten GitHub repositories with people who need simple digital tools but can't afford custom software.

> 🥈 **2nd place, Classic category** at the [BIT Festival 2026](https://bit.bestgliwice.pl/) hackathon (Gliwice, Poland), theme *"Nie marnuj, podaj dalej"* ("Don't waste it, pass it on"). Built in 24 hours by team Burmalda.

This repository is a project showcase. The source code is not published here because I plan to keep developing the project.

## The problem

Almost every developer has a *repository graveyard*: dozens of apps that are 70-90% finished, left behind after a course, a hackathon or a side project. At the same time, small business owners, local NGOs, sports clubs and community initiatives need exactly this kind of simple tool, and can't pay for custom software or complicated SaaS.

Existing marketplaces such as SideProjectors or Flippa sell projects for money to developers and investors. GitHub Explore requires technical keywords and reading raw repositories. Neither helps a non-technical person with a real need.

## How it works

**For people with a need (no account required)**
1. Describe the problem in plain language, for example "I run a small beauty salon and need a simple booking calendar with client history".
2. Get 3-5 matching projects, each with an honest breakdown of *what it already does* and *what is still missing*.
3. Send the author a request: use it, co-develop it, or take over maintenance.
4. If nothing matches, publish the need on a public **Needs Board** so an author can answer it later.

**For project authors**
1. Sign in with GitHub and pick an abandoned repository.
2. An AI-generated project card (plain-language description, tags, stack, readiness level, what works and what is missing) is ready in under 15 seconds, along with a ready-to-copy LinkedIn post.
3. Choose a licence and a handover mode: *take and use*, *looking for a co-author*, or *hand over maintenance*.
4. Receive structured requests in an in-app inbox and by email.

## Key features

- GitHub OAuth import of repositories (metadata and README only, never private code)
- AI-generated project cards and semantic matching with gap analysis (vector search plus LLM re-ranking)
- Public catalogue with filters, shareable project pages that double as an author "experience card"
- Requests to authors with anti-spam protection (honeypot, rate limiting, server-side validation) and no public exposure of contact emails
- Public Needs Board where authors can reply "I have a solution"
- Accessible UI: keyboard navigation, high-contrast and large-font toggles, PWA manifest
- Provider abstraction for AI with a deterministic mock, so tests run without external secrets

## Tech stack

Next.js (App Router), React, TypeScript (strict), Tailwind CSS, shadcn/ui, PostgreSQL with pgvector (Supabase), Prisma, Auth.js, Google Gemini on Vertex AI, Resend, Vitest, Playwright, OpenAPI-generated types.

## Architecture in one picture

```text
Browser (PWA, accessible UI)
  -> Next.js App Router (server components + route handlers)
       -> Auth (GitHub OAuth)      -> GitHub REST API (repo metadata, README)
       -> AI layer (Gemini | mock) -> Email (Resend)
       -> Anti-spam guard          -> Validation (Zod)
  -> PostgreSQL + pgvector (projects, needs, requests, embeddings)
```

## Status

Working prototype from the hackathon. Further development is planned.

## Contact

Roman Dovhal, fullstack developer. Find me on [GitHub](https://github.com/RomanDovhal).

## License

[MIT](LICENSE) © 2026 Roman Dovhal
