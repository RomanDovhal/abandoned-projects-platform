import { createNeedSchema } from "@/server/validation";
import type { operations } from "@/types/api";
import { pl } from "@/features/i18n/pl";

type NeedList = operations["listNeeds"]["responses"][200]["content"]["application/json"];
type CreateNeed = operations["createNeed"];
type NeedPayload = CreateNeed["requestBody"]["content"]["application/json"];
export type PublicNeed = CreateNeed["responses"][201]["content"]["application/json"];

export const emptyDraft = { title: "", description: "", tags: "" };

export function needPrefill(query: Record<string, string | string[] | undefined>) {
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value) ?? "";
  return {
    title: first(query.title),
    description: first(query.description),
    tags: [query.tags ?? []].flat().join(", "),
  };
}

export async function listNeeds(signal: AbortSignal) {
  const response = await fetch("/api/needs", { signal, cache: "no-store" });
  if (!response.ok) throw new Error(pl.needs.loadError);
  const { items }: NeedList = await response.json();
  return items
    .filter((need) => need.status === "OPEN")
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function publishNeed(draft: typeof emptyDraft, website: FormDataEntryValue | null) {
  const result = createNeedSchema.safeParse({
    ...draft,
    tags: draft.tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    website,
  });
  if (!result.success) {
    const field = result.error.issues[0]?.path[0];
    if (field === "title" || field === "description" || field === "tags") {
      return { feedback: pl.needs.validation[field] };
    }
    return { feedback: pl.needs.publishError };
  }

  const payload: NeedPayload = result.data;
  try {
    const response = await fetch("/api/needs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.status !== 201) return { feedback: pl.needs.publishError };
    const need: PublicNeed = await response.json();
    return { feedback: pl.needs.published, need };
  } catch {
    return { feedback: pl.needs.publishError };
  }
}
