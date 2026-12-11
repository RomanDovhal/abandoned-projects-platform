import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const { generateContent, embedContent, clients } = vi.hoisted(() => ({
  generateContent: vi.fn(),
  embedContent: vi.fn(),
  clients: [] as unknown[],
}));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent, embedContent };
    constructor(options: unknown) {
      clients.push(options);
    }
  },
}));

import { GoogleGenAiProvider } from "@/server/ai/vertex";
import type { AiConfig } from "@/server/ai/types";

const config: AiConfig = {
  provider: "gemini",
  apiKey: "key",
  project: "",
  location: "europe-central2",
  textModel: "gemini-text",
  embeddingModel: "gemini-embedding",
  embeddingDim: 3,
};

const schema = z.object({ answer: z.string() });
const options = { prompt: "p", systemInstruction: "s", schema, task: "chat_plan" as const };

beforeEach(() => {
  vi.clearAllMocks();
  clients.length = 0;
  vi.unstubAllEnvs();
});

describe("GoogleGenAiProvider setup", () => {
  it("requires an API key for the Gemini API", () => {
    expect(() => new GoogleGenAiProvider({ ...config, apiKey: "" })).toThrow("GEMINI_API_KEY");
  });

  it("requires a project for Vertex AI", () => {
    expect(() => new GoogleGenAiProvider({ ...config, provider: "vertex" })).toThrow(
      "GOOGLE_CLOUD_PROJECT",
    );
  });

  it("uses a separate client when embeddings live in another Vertex region", () => {
    vi.stubEnv("GOOGLE_CLOUD_EMBEDDING_LOCATION", "us-central1");

    const provider = new GoogleGenAiProvider({ ...config, provider: "vertex", project: "demo" });

    expect(provider.name).toBe("vertex");
    expect(clients).toEqual([
      { vertexai: true, project: "demo", location: "europe-central2" },
      { vertexai: true, project: "demo", location: "us-central1" },
    ]);
  });
});

describe("generateJson", () => {
  it("parses JSON wrapped in code fences", async () => {
    generateContent.mockResolvedValue({ text: '```json\n{"answer":"tak"}\n```' });

    await expect(new GoogleGenAiProvider(config).generateJson(options)).resolves.toEqual({
      answer: "tak",
    });
  });

  it("retries once, with temperature 0, when the first answer is invalid", async () => {
    generateContent
      .mockResolvedValueOnce({ text: "{not json" })
      .mockResolvedValueOnce({ text: '{"answer":"tak"}' });

    await expect(new GoogleGenAiProvider(config).generateJson(options)).resolves.toEqual({
      answer: "tak",
    });
    expect(generateContent.mock.calls[1]?.[0].config.temperature).toBe(0);
  });

  it("fails after two invalid answers", async () => {
    generateContent.mockResolvedValue({ text: '{"wrong":1}' });

    await expect(new GoogleGenAiProvider(config).generateJson(options)).rejects.toThrow();
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("fails on an empty response", async () => {
    generateContent.mockResolvedValue({ text: "" });

    await expect(new GoogleGenAiProvider(config).generateJson(options)).rejects.toThrow("empty");
  });
});

describe("embed", () => {
  it("returns a unit-length vector of the configured size", async () => {
    embedContent.mockResolvedValue({ embeddings: [{ values: [3, 0, 4] }] });

    const vector = await new GoogleGenAiProvider(config).embed("tekst", "RETRIEVAL_QUERY");

    expect(vector).toEqual([0.6, 0, 0.8]);
    expect(embedContent.mock.calls[0]?.[0].config).toEqual({
      outputDimensionality: 3,
      taskType: "RETRIEVAL_QUERY",
    });
  });

  it("rejects an embedding of the wrong length", async () => {
    embedContent.mockResolvedValue({ embeddings: [{ values: [1, 2] }] });

    await expect(new GoogleGenAiProvider(config).embed("tekst")).rejects.toThrow("length");
  });
});
