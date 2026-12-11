import { MockAiProvider } from "./mock";
import { getAiConfig, type AiProvider } from "./types";
import { GoogleGenAiProvider } from "./vertex";

export {
  DEFAULT_EMBEDDING_DIM,
  DEFAULT_EMBEDDING_MODEL,
  DEFAULT_TEXT_MODEL,
  getAiConfig,
  type AiConfig,
  type AiProvider,
  type AiProviderName,
  type AiTaskKind,
  type EmbedTaskType,
  type GenerateJsonOptions,
} from "./types";
export { MockAiProvider } from "./mock";
export { GoogleGenAiProvider, VertexAiProvider } from "./vertex";

export function getAiProvider(
  env: Readonly<Record<string, string | undefined>> = process.env,
): AiProvider {
  const config = getAiConfig(env);
  if (config.provider === "vertex" || config.provider === "gemini") {
    return new GoogleGenAiProvider(config);
  }
  return new MockAiProvider(config.embeddingDim);
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length || a.length === 0) {
    throw new Error("Vectors must have the same non-zero length.");
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
