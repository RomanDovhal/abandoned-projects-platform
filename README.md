<div align="center">

<a href="docs/presentation.pdf"><img src="docs/01-cover.jpg" alt="Abandoned Projects Platform: cover slide" width="860"></a>

# Abandoned Projects Platform

**Give abandoned code a second life.**<br>
A free platform that matches forgotten GitHub repositories with people who need simple digital tools.

![BIT Festival 2026](https://img.shields.io/badge/BIT%20Festival%202026-2nd%20place-silver?style=for-the-badge)
![Category](https://img.shields.io/badge/category-Classic-blue?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-green?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20%2B%20pgvector-336791?style=flat-square&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)

[**📄 Pitch deck (PDF, in Polish)**](docs/presentation.pdf)

</div>

---

## 🏆 Hackathon result

Built in 24 hours by team **Burmalda** at the **[BIT Festival 2026](https://bit.bestgliwice.pl/)** hackathon in Gliwice, Poland, and awarded **2nd place in the Classic category**. The theme was *"Nie marnuj, podaj dalej"* ("Don't waste it, pass it on").

> This repository is a project showcase. The source code is not published here because I plan to keep developing the project.

## 💡 The problem

Two groups of people never meet.

| Developers | Small businesses, NGOs, communities |
| --- | --- |
| Finished or almost finished apps gather dust on GitHub | Run on a notebook, Excel and Messenger |
| No time to promote them | Don't know the words "CRM" or "open source" |
| No idea who could use them | Can't afford a software house, and SaaS is too expensive and too complicated |

**The code they need often already exists. It is just sitting on a shelf.**

Marketplaces like SideProjectors or Flippa sell projects to developers and investors. GitHub Explore expects technical keywords. Neither helps a salon owner who just wants a booking calendar.

## 🔎 How it works

<table>
<tr>
<td width="50%" valign="top">

### I'm looking for a tool
*No account, in plain language.*

1. Describe the problem in everyday words.
2. Get matching free projects, ranked by meaning rather than by keywords.
3. See **what it already does**, **what is missing** and whether it can be used in a business.
4. Send the author a request: use it, co-develop it, or take over maintenance.

</td>
<td width="50%" valign="top">

### I have a project
*Sign in with GitHub.*

1. Pick a repository.
2. AI reads the README and writes a project card and a LinkedIn post in seconds.
3. Add screenshots, a demo link and the project stage.
4. Choose a handover mode, review everything, publish.

</td>
</tr>
</table>

<p align="center">
  <a href="docs/presentation.pdf"><img src="docs/03-search-demo.jpg" alt="Search by plain-language description" width="48%"></a>
  <a href="docs/presentation.pdf"><img src="docs/04-project-card.jpg" alt="AI-generated project card" width="48%"></a>
</p>

### Smart details

- **Honest about gaps.** A relevance threshold replaces "anything will do". If nothing fits, the need goes to a public **Needs Board** with one click, and developers can answer "I have a solution".
- **GitHub fallback.** When the catalogue has fewer than 3 matches, the platform searches GitHub itself, using only open licences and no forks. Results are clearly labelled as found on GitHub.
- **A chat assistant** asks what matters (who is it for, is it for a business, must it work right away) and recommends only projects it really found.
- **Licences in plain language**, for example "also for business use".

## ⚙️ Under the hood

<p align="center">
  <a href="docs/presentation.pdf"><img src="docs/05-how-it-works.jpg" alt="Matching pipeline" width="860"></a>
</p>

```text
plain-language need
   -> AI interprets category and audience
   -> 768-dimension embedding
   -> pgvector similarity search
   -> relevance threshold
   -> "what it has" / "what is missing"

fewer than 3 catalogue hits?
   -> GitHub search with AI-written queries
   -> open licence + no forks filter
   -> AI project card + second relevance check
   -> saved to the catalogue for next time
```

**Stack:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS, shadcn/ui, PostgreSQL + pgvector (Supabase), Prisma, Auth.js, Google Gemini on Vertex AI, GitHub API, Resend, OpenAPI 3.1, Vitest, Playwright.

## 🤝 Built to be fair to both sides

- **Licences:** only open licences. The platform links to the original and never copies code, and a repository owner can claim their card.
- **Privacy:** people looking for tools never need to sign in, and email addresses never appear on public pages.
- **Abuse protection:** bot protection and rate limiting on every public form.
- **Quality:** OpenAPI contract, unit and end-to-end tests, secret scanning and security analysis in CI.

## 📊 In numbers

<p align="center">
  <a href="docs/presentation.pdf"><img src="docs/06-numbers.jpg" alt="The project in numbers" width="860"></a>
</p>

| | |
| --- | --- |
| **89** projects in the demo catalogue | 9 from authors, 80 from GitHub |
| **10** categories | 43 subcategories |
| **13** audience groups | from beauty salons to animal shelters |
| **~3 s** per project card | from README to a Polish description |
| **117** unit tests | plus E2E tests in CI |
| **0 PLN** for users | and it should stay that way |

## 🗺️ What's next

- **Partners:** NGOs and universities, so student projects reach people instead of ending with a grade.
- **Notifications:** an author is told when a new need matches their project.
- **Deployments:** IT volunteers who help set the tool up where there is no IT person.

## 📬 Contact

**Roman Dovhal**, fullstack developer. [GitHub](https://github.com/RomanDovhal)

## 📄 License

[MIT](LICENSE) © 2026 Roman Dovhal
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
