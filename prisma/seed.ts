import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { HandoverMode, PrismaClient, ReadinessLevel } from "@prisma/client";
import { getAiProvider } from "../src/server/ai";
import { toPgVectorLiteral } from "../src/server/db";
import { needEmbeddingText, projectEmbeddingText } from "../src/server/embedding-text";

interface SeedProject {
  slug: string;
  repoFullName: string;
  repoUrl: string;
  title: string;
  summary: string;
  tags: string[];
  subcategories: string[];
  audiences: string[];
  stack: string[];
  readiness: ReadinessLevel;
  licence: string;
  mode: HandoverMode;
  whatWorks: string[];
  whatMissing: string[];
  linkedinText: string;
  /** "GITHUB" simulates a harvested repo (no Abandoned Projects owner, mode USE). Defaults to "AUTHOR". */
  source?: "AUTHOR" | "GITHUB";
}

interface SeedNeed {
  title: string;
  description: string;
  tags: string[];
  subcategories: string[];
  audiences: string[];
  withDemoResponse?: boolean;
}

interface SeedFile {
  demoAuthor: {
    githubLogin: string;
    name: string;
    email: string;
    image: string;
  };
  projects: SeedProject[];
  needs: SeedNeed[];
}

// Load local env (DATABASE_URL, AI_PROVIDER, GEMINI_API_KEY…) — tsx does not read .env.local itself.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const seedPath = path.resolve(process.cwd(), "prisma/seed/projects.json");
  const raw = readFileSync(seedPath, "utf8");
  const data = JSON.parse(raw) as SeedFile;
  const ai = getAiProvider();

  console.info(`Seeding Abandoned Projects database using AI provider: ${ai.name}`);

  const author = await prisma.user.upsert({
    where: { githubLogin: data.demoAuthor.githubLogin },
    update: {
      name: data.demoAuthor.name,
      image: data.demoAuthor.image,
    },
    create: {
      githubLogin: data.demoAuthor.githubLogin,
      name: data.demoAuthor.name,
      email: data.demoAuthor.email,
      image: data.demoAuthor.image,
    },
  });

  let salonProjectId: string | null = null;

  for (const project of data.projects) {
    const saved = await prisma.project.upsert({
      where: { slug: project.slug },
      update: {
        title: project.title,
        summary: project.summary,
        tags: project.tags,
        subcategories: project.subcategories,
        audiences: project.audiences,
        stack: project.stack,
        readiness: project.readiness,
        licence: project.licence,
        mode: project.mode,
        whatWorks: project.whatWorks,
        whatMissing: project.whatMissing,
        linkedinText: project.linkedinText,
        repoUrl: project.repoUrl,
        repoFullName: project.repoFullName,
        published: true,
      },
      create: {
        slug: project.slug,
        ownerId: project.source === "GITHUB" ? null : author.id,
        source: project.source === "GITHUB" ? "GITHUB" : "AUTHOR",
        repoUrl: project.repoUrl,
        repoFullName: project.repoFullName,
        title: project.title,
        summary: project.summary,
        tags: project.tags,
        subcategories: project.subcategories,
        audiences: project.audiences,
        stack: project.stack,
        readiness: project.readiness,
        licence: project.licence,
        mode: project.mode,
        whatWorks: project.whatWorks,
        whatMissing: project.whatMissing,
        linkedinText: project.linkedinText,
        published: true,
      },
    });

    if (project.slug === "salonbook-rezerwacje-kosmetyczne") {
      salonProjectId = saved.id;
    }

    const embedding = await ai.embed(projectEmbeddingText(project), "RETRIEVAL_DOCUMENT");
    const vectorLiteral = toPgVectorLiteral(embedding);

    await prisma.$executeRaw`
      UPDATE "Project"
      SET "embedding" = ${vectorLiteral}::vector
      WHERE "id" = ${saved.id}
    `;
  }

  for (const need of data.needs) {
    const existing = await prisma.need.findFirst({
      where: { title: need.title },
    });

    const needData = {
      title: need.title,
      description: need.description,
      tags: need.tags,
      subcategories: need.subcategories,
      audiences: need.audiences,
    };
    const savedNeed = existing
      ? await prisma.need.update({ where: { id: existing.id }, data: needData })
      : await prisma.need.create({ data: needData });

    const embedding = await ai.embed(needEmbeddingText(need), "RETRIEVAL_DOCUMENT");
    const vectorLiteral = toPgVectorLiteral(embedding);

    await prisma.$executeRaw`
      UPDATE "Need"
      SET "embedding" = ${vectorLiteral}::vector
      WHERE "id" = ${savedNeed.id}
    `;

    if (need.withDemoResponse) {
      const responseCount = await prisma.needResponse.count({
        where: { needId: savedNeed.id },
      });
      if (responseCount === 0) {
        await prisma.needResponse.create({
          data: {
            needId: savedNeed.id,
            authorId: author.id,
            projectId: salonProjectId,
            repoUrl: "https://github.com/marek-dev/terminarz-studio",
            message:
              "Mam prosty kalendarz rezerwacji Terminarz Studio — w jeden weekend mogę go dostosować do rezerwacji trzech sal w domu kultury.",
          },
        });
      }
    }
  }

  console.info(
    `Seed complete: ${data.projects.length} projects and ${data.needs.length} needs ready.`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
