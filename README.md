<div align="center">

<a href="docs/presentation.pdf"><img src="docs/01-cover.jpg" alt="Abandoned Projects Platform: cover slide" width="860"></a>

# Abandoned Projects Platform

**Give abandoned code a second life.**<br>
A free platform that matches forgotten GitHub repositories with people who need simple digital tools.

![BIT Festival 2026](https://img.shields.io/badge/BIT%20Festival%202026-2nd%20place-silver?style=for-the-badge)
![Category](https://img.shields.io/badge/category-Classic-blue?style=for-the-badge)
![License](https://img.shields.io/badge/license-All%20rights%20reserved-red?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20%2B%20pgvector-336791?style=flat-square&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white)

[**📄 Pitch deck (PDF)**](docs/presentation.pdf)

</div>

---

## 🏆 Hackathon result

Built in 24 hours by team **Burmalda** at the **[BIT Festival 2026](https://bit.bestgliwice.pl/)** hackathon in Gliwice, Poland, and awarded **2nd place in the Classic category**. The theme was _"Nie marnuj, podaj dalej"_ ("Don't waste it, pass it on").

> The full source code is published here for viewing and evaluation only. It is **not open source**: see [LICENSE](LICENSE).

## 💡 The problem

Two groups of people never meet.

| Developers                                             | Small businesses, NGOs, communities                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Finished or almost finished apps gather dust on GitHub | Run on a notebook, Excel and Messenger                                       |
| No time to promote them                                | Don't know the words "CRM" or "open source"                                  |
| No idea who could use them                             | Can't afford a software house, and SaaS is too expensive and too complicated |

**The code they need often already exists. It is just sitting on a shelf.**

Marketplaces like SideProjectors or Flippa sell projects to developers and investors. GitHub Explore expects technical keywords. Neither helps a salon owner who just wants a booking calendar.

## 🔎 How it works

<table>
<tr>
<td width="50%" valign="top">

### I'm looking for a tool

_No account, in plain language._

1. Describe the problem in everyday words.
2. Get matching free projects, ranked by meaning rather than by keywords.
3. See **what it already does**, **what is missing** and whether it can be used in a business.
4. Send the author a request: use it, co-develop it, or take over maintenance.

</td>
<td width="50%" valign="top">

### I have a project

_Sign in with GitHub._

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

|                                       |                                       |
| ------------------------------------- | ------------------------------------- |
| **89** projects in the demo catalogue | 9 from authors, 80 from GitHub        |
| **10** categories                     | 43 subcategories                      |
| **13** audience groups                | from beauty salons to animal shelters |
| **~3 s** per project card             | from README to a Polish description   |
| **223** unit tests                    | ~93% line coverage, plus E2E in CI    |
| **0 PLN** for users                   | and it should stay that way           |

## 🗺️ What's next

- **Partners:** NGOs and universities, so student projects reach people instead of ending with a grade.
- **Notifications:** an author is told when a new need matches their project.
- **Deployments:** IT volunteers who help set the tool up where there is no IT person.

## 📬 Contact

**Roman Dovhal**, fullstack developer. [GitHub](https://github.com/RomanDovhal)

## 🛠️ Run locally

```bash
cp .env.example .env.local   # set AI_PROVIDER=mock for offline development
pnpm install
pnpm db:generate
pnpm api:types
pnpm db:migrate
pnpm seed
pnpm dev
```

| Script                         | Purpose                                                       |
| ------------------------------ | ------------------------------------------------------------- |
| `pnpm dev` / `pnpm build`      | Development server / production build                         |
| `pnpm typecheck` / `pnpm lint` | TypeScript strict check / ESLint + Prettier                   |
| `pnpm test` / `pnpm e2e`       | Vitest unit tests / Playwright E2E (desktop and mobile)       |
| `pnpm seed`                    | Seed demo projects and needs from `prisma/seed/projects.json` |
| `pnpm api:types`               | Regenerate API types from `openapi/api.yaml`                  |

More detail: [product spec](docs/spec.md), [architecture](docs/architecture.md), [decision log](docs/decisions.md).

## 📄 License

© 2026 Roman Dovhal. All rights reserved. The code is published for viewing only; using, copying, modifying or deploying it requires written permission. See [LICENSE](LICENSE).
