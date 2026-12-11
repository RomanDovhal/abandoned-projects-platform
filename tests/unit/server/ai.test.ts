import { describe, expect, it } from "vitest";
import { z } from "zod";
import { cosineSimilarity, getAiConfig, getAiProvider, MockAiProvider } from "@/server/ai";
import { toPgVectorLiteral } from "@/server/db";

describe("AI layer", () => {
  it("defaults to mock provider with 768 embedding dimensions", () => {
    const config = getAiConfig({});
    expect(config.provider).toBe("mock");
    expect(config.embeddingDim).toBe(768);
    expect(config.textModel).toBe("gemini-2.5-flash");
    expect(config.embeddingModel).toBe("gemini-embedding-001");
  });

  it("reads model IDs and embedding dimension from env", () => {
    const config = getAiConfig({
      AI_PROVIDER: "vertex",
      GOOGLE_CLOUD_PROJECT: "demo-project",
      GOOGLE_CLOUD_LOCATION: "europe-west4",
      GEMINI_TEXT_MODEL: "gemini-2.5-pro",
      GEMINI_EMBEDDING_MODEL: "gemini-embedding-001",
      EMBEDDING_DIM: "512",
    });
    expect(config.provider).toBe("vertex");
    expect(config.project).toBe("demo-project");
    expect(config.location).toBe("europe-west4");
    expect(config.textModel).toBe("gemini-2.5-pro");
    expect(config.embeddingDim).toBe(512);
  });

  it("generates deterministic unit vectors ranking the salon query above unrelated topics", async () => {
    const provider = new MockAiProvider(768);

    const queryVec = await provider.embed(
      "Prowadzę mały salon kosmetyczny, potrzebuję prostego kalendarza rezerwacji wizyt i kartoteki klientek z historią zabiegów.",
      "RETRIEVAL_QUERY",
    );
    const queryVecRepeat = await provider.embed(
      "Prowadzę mały salon kosmetyczny, potrzebuję prostego kalendarza rezerwacji wizyt i kartoteki klientek z historią zabiegów.",
      "RETRIEVAL_QUERY",
    );
    const salonDoc = await provider.embed(
      "SalonBook kalendarz rezerwacji wizyt dla salonu kosmetycznego i kartoteka klientek z historią zabiegów",
      "RETRIEVAL_DOCUMENT",
    );
    const beehiveDoc = await provider.embed(
      "System do monitorowania pasieki pszczół i czujników temperatury w ulach",
      "RETRIEVAL_DOCUMENT",
    );

    expect(queryVec).toHaveLength(768);
    expect(queryVec).toEqual(queryVecRepeat);

    const norm = Math.sqrt(queryVec.reduce((sum, v) => sum + v * v, 0));
    expect(norm).toBeCloseTo(1, 5);

    const salonScore = cosineSimilarity(queryVec, salonDoc);
    const beehiveScore = cosineSimilarity(queryVec, beehiveDoc);
    expect(salonScore).toBeGreaterThan(beehiveScore);
    expect(salonScore).toBeGreaterThan(0.35);
  });

  it("generates valid Polish card JSON in mock mode", async () => {
    const provider = getAiProvider({ AI_PROVIDER: "mock" });
    const schema = z.object({
      title: z.string().min(1),
      summary: z.string().min(10),
      tags: z.array(z.string()).min(1),
      stack: z.array(z.string()).min(1),
      readiness: z.enum(["PROTOTYPE", "MVP", "READY"]),
      whatWorks: z.array(z.string()).min(1),
      whatMissing: z.array(z.string()).min(1),
      linkedinText: z.string().min(10),
      suggestedLicence: z.string().min(1),
      suggestedMode: z.enum(["USE", "CO_DEVELOP", "TAKE_OVER"]),
    });

    const card = await provider.generateJson({
      prompt: "repoFullName: marek-dev/salon-book",
      schema,
      task: "generate_card",
    });

    expect(card.title).toContain("Salon Book");
    expect(card.linkedinText).toContain("#AbandonedProjects");
  });

  it("formats pgvector literals safely", () => {
    expect(toPgVectorLiteral([0.1, -0.25, 1])).toBe("[0.1,-0.25,1]");
    expect(() => toPgVectorLiteral([])).toThrow();
    expect(() => toPgVectorLiteral([Number.NaN])).toThrow();
  });
});

describe("Gemini API key provider", () => {
  it("selects the gemini provider with an API key", async () => {
    const { getAiConfig, getAiProvider } = await import("@/server/ai");
    const env = { AI_PROVIDER: "gemini", GEMINI_API_KEY: " test-key " };
    expect(getAiConfig(env)).toMatchObject({ provider: "gemini", apiKey: "test-key" });
    expect(getAiProvider(env).name).toBe("gemini");
  });

  it("fails fast without a key and falls back to mock for unknown providers", async () => {
    const { getAiProvider } = await import("@/server/ai");
    expect(() => getAiProvider({ AI_PROVIDER: "gemini" })).toThrow(/GEMINI_API_KEY/);
    expect(getAiProvider({ AI_PROVIDER: "openai" }).name).toBe("mock");
  });
});
