import { GoogleGenAI } from "@google/genai";
import type { AiConfig, AiProvider, EmbedTaskType, GenerateJsonOptions } from "./types";

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function normalizeUnitVector(values: number[]): number[] {
  const norm = Math.sqrt(values.reduce((acc, v) => acc + v * v, 0));
  if (norm === 0) return values;
  return values.map((v) => v / norm);
}

/**
 * Google Gemini through `@google/genai` — either the Gemini API with an API key
 * (`AI_PROVIDER=gemini`, `GEMINI_API_KEY`) or Vertex AI with ADC (`AI_PROVIDER=vertex`).
 */
export class GoogleGenAiProvider implements AiProvider {
  public readonly name: "gemini" | "vertex";
  private readonly client: GoogleGenAI;
  /** Embeddings may live in another Vertex region than the text model (e.g. text only in "global"). */
  private readonly embedClient: GoogleGenAI;
  private readonly config: AiConfig;

  constructor(config: AiConfig) {
    this.config = config;
    if (config.provider === "gemini") {
      if (!config.apiKey) {
        throw new Error("GEMINI_API_KEY is required when AI_PROVIDER=gemini.");
      }
      this.name = "gemini";
      this.client = new GoogleGenAI({ apiKey: config.apiKey });
      this.embedClient = this.client;
      return;
    }
    if (!config.project) {
      throw new Error("GOOGLE_CLOUD_PROJECT is required when AI_PROVIDER=vertex.");
    }
    this.name = "vertex";
    this.client = new GoogleGenAI({
      vertexai: true,
      project: config.project,
      location: config.location,
    });
    const embedLocation = process.env.GOOGLE_CLOUD_EMBEDDING_LOCATION?.trim();
    this.embedClient =
      embedLocation && embedLocation !== config.location
        ? new GoogleGenAI({ vertexai: true, project: config.project, location: embedLocation })
        : this.client;
  }

  /**
   * JSON mode occasionally returns malformed JSON or misses a field; one retry fixes most cases.
   * Network / quota errors are not retried here — callers have their own fallbacks.
   */
  async generateJson<T>(options: GenerateJsonOptions<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await this.client.models.generateContent({
        model: this.config.textModel,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          responseMimeType: "application/json",
          temperature: attempt === 0 ? 0.2 : 0,
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error("Gemini returned an empty response.");
      }

      try {
        const parsed: unknown = JSON.parse(stripJsonCodeFences(rawText));
        return options.schema.parse(parsed);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Gemini returned invalid JSON.");
  }

  async embed(text: string, taskType: EmbedTaskType = "RETRIEVAL_DOCUMENT"): Promise<number[]> {
    const response = await this.embedClient.models.embedContent({
      model: this.config.embeddingModel,
      contents: text,
      config: {
        outputDimensionality: this.config.embeddingDim,
        taskType,
      },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length !== this.config.embeddingDim) {
      throw new Error(
        `Gemini returned an unexpected embedding length (expected ${this.config.embeddingDim}).`,
      );
    }

    return normalizeUnitVector(values);
  }
}

/** @deprecated Kept for existing imports — use `GoogleGenAiProvider`. */
export const VertexAiProvider = GoogleGenAiProvider;
