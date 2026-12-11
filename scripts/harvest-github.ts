/**
 * Fills the catalogue with abandoned public GitHub repositories (author not on Abandoned Projects).
 *
 *   pnpm harvest                 # up to 60 projects in total, all categories
 *   pnpm harvest --limit 10      # add at most 10 in this run
 *   pnpm harvest --dry-run       # only list what would be harvested (no AI, no DB writes)
 *   pnpm harvest --only rezerwacje-wizyt,faktury --stale-months 12 --min-stars 5
 *
 * Env: DATABASE_URL, AI_PROVIDER (+ GEMINI_API_KEY), optional GITHUB_TOKEN (faster search).
 */
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const { values } = parseArgs({
  options: {
    limit: { type: "string" },
    only: { type: "string" },
    "stale-months": { type: "string" },
    "min-stars": { type: "string" },
    "per-subcategory": { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

const toNumber = (value: string | undefined) => (value ? Number.parseInt(value, 10) : undefined);

async function main(): Promise<void> {
  // Imported after the env is loaded: the Prisma client and AI provider read it on import.
  const { harvestGitHub } = await import("../src/server/harvest");
  const { db } = await import("../src/server/db");
  try {
    const report = await harvestGitHub({
      limit: toNumber(values.limit),
      staleMonths: toNumber(values["stale-months"]),
      minStars: toNumber(values["min-stars"]),
      perSubcategory: toNumber(values["per-subcategory"]),
      subcategories: values.only
        ?.split(",")
        .map((slug) => slug.trim())
        .filter(Boolean),
      dryRun: values["dry-run"],
      token: process.env.GITHUB_TOKEN?.trim() || undefined,
      log: (message) => console.info(message),
    });
    console.info(
      `\nGotowe: dodano ${report.added.length}, pominięto ${report.skipped.length}, ` +
        `zapytań do GitHuba: ${report.searches}.`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error("Harvest failed:", error);
  process.exitCode = 1;
});
