import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const db: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

/**
 * Formats a finite numeric embedding vector as a pgvector literal (`[0.1,0.2,...]`).
 * Throws if any element is non-finite to guarantee safe raw SQL casting.
 */
export function toPgVectorLiteral(values: readonly number[]): string {
  if (values.length === 0) {
    throw new Error("Embedding vector cannot be empty");
  }
  const formatted = values.map((v) => {
    if (!Number.isFinite(v)) {
      throw new Error("Embedding vector contains non-finite value");
    }
    return Number(v.toFixed(6));
  });
  return `[${formatted.join(",")}]`;
}
