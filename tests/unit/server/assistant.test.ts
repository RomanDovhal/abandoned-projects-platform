import { describe, expect, it } from "vitest";
import { MockAiProvider } from "@/server/ai/mock";
import type { ProjectSummary } from "@/server/api-types";
import {
  chatAnswerSchema,
  chatPlanSchema,
  chatTranscript,
  criteriaToFilters,
  meetsReadiness,
  resolvePicks,
  sanitizeCriteria,
  sanitizeSuggestions,
  userText,
} from "@/server/assistant";
import { chatRequestSchema } from "@/server/validation";

const project = (id: string, readiness: ProjectSummary["readiness"] = "MVP") =>
  ({
    id,
    slug: id,
    title: `Projekt ${id}`,
    summary: `Opis projektu ${id}. Drugie zdanie.`,
    readiness,
  }) as ProjectSummary;

describe("assistant criteria", () => {
  it("keeps only known taxonomy values and falls back to the user's words", () => {
    expect(
      sanitizeCriteria(
        {
          query: "Katalog zwierząt do adopcji dla schroniska",
          category: "organizacje",
          audience: "ngo",
          commercial: true,
          readiness: "READY",
        },
        "fallback",
      ),
    ).toEqual({
      query: "Katalog zwierząt do adopcji dla schroniska",
      category: "organizacje",
      audience: "ngo",
      commercial: true,
      readiness: "READY",
    });
    expect(
      sanitizeCriteria({ query: "x", category: "wymyslona", audience: "kosmici" }, "salon wizyty"),
    ).toEqual({
      query: "salon wizyty",
      category: null,
      audience: null,
      commercial: false,
      readiness: null,
    });
  });

  it("maps criteria to hard filters and can relax the field", () => {
    const criteria = {
      query: "q",
      category: "kalendarze",
      audience: "uroda",
      commercial: true,
      readiness: null,
    };
    expect(criteriaToFilters(criteria)).toEqual({
      category: "kalendarze",
      audience: "uroda",
      licence: "komercyjnie",
    });
    expect(criteriaToFilters(criteria, true)).toEqual({ licence: "komercyjnie" });
  });

  it("treats readiness as a minimum", () => {
    expect(meetsReadiness(project("a", "READY"), "MVP")).toBe(true);
    expect(meetsReadiness(project("a", "PROTOTYPE"), "MVP")).toBe(false);
    expect(meetsReadiness(project("a", "PROTOTYPE"), null)).toBe(true);
  });
});

describe("assistant answers are grounded in real search results", () => {
  const hits = [
    { project: project("a"), score: 0.9 },
    { project: project("b"), score: 0.8 },
  ];

  it("drops invented or duplicated project ids", () => {
    const picks = resolvePicks(
      [
        { id: "b", reason: "Pasuje." },
        { id: "wymyslony", reason: "Nie istnieje." },
        { id: "b", reason: "Duplikat." },
      ],
      hits,
    );
    expect(picks.map((pick) => pick.project.id)).toEqual(["b"]);
    expect(picks[0]?.reason).toBe("Pasuje.");
  });

  it("falls back to the best hits when the AI returned no picks at all", () => {
    expect(resolvePicks([], hits).map((pick) => pick.reason)).toEqual([
      "Opis projektu a.",
      "Opis projektu b.",
    ]);
  });

  it("keeps quick replies short and unique", () => {
    expect(
      sanitizeSuggestions([
        "Tak, w firmie",
        "Tak, w firmie",
        "x",
        "a".repeat(80),
        "Gotowe od razu",
      ]),
    ).toEqual(["Tak, w firmie", "Gotowe od razu"]);
  });
});

describe("conversation handling", () => {
  const messages = [
    { role: "user" as const, content: "Cześć" },
    { role: "assistant" as const, content: "W czym pomóc?" },
    { role: "user" as const, content: "Salon,\n zapisy na wizyty" },
  ];

  it("builds a one-line-per-message transcript", () => {
    expect(chatTranscript(messages)).toBe(
      "Użytkownik: Cześć\nAsystent: W czym pomóc?\nUżytkownik: Salon, zapisy na wizyty",
    );
    expect(userText(messages)).toBe("Cześć Salon, zapisy na wizyty");
  });

  it("validates requests: the last message is the user's and the length is capped", () => {
    expect(chatRequestSchema.safeParse({ messages }).success).toBe(true);
    expect(chatRequestSchema.safeParse({ messages: messages.slice(0, 2) }).success).toBe(false);
    expect(
      chatRequestSchema.safeParse({
        messages: Array.from({ length: 25 }, () => ({ role: "user", content: "a" })),
      }).success,
    ).toBe(false);
    expect(
      chatRequestSchema.safeParse({ messages: [{ role: "system", content: "x" }] }).success,
    ).toBe(false);
  });

  it("the mock AI asks first, then searches with criteria from the conversation", async () => {
    const ai = new MockAiProvider(768);
    const ask = await ai.generateJson({
      prompt: "ROZMOWA:\nUżytkownik: Cześć",
      schema: chatPlanSchema,
      task: "chat_plan",
    });
    expect(ask.search).toBeNull();
    expect(ask.reply).toMatch(/\?/);

    const search = await ai.generateJson({
      prompt:
        "ROZMOWA:\nUżytkownik: Prowadzę salon kosmetyczny w firmie i potrzebuję rezerwacji wizyt",
      schema: chatPlanSchema,
      task: "chat_plan",
    });
    expect(search.search).toMatchObject({ commercial: true });
    expect(search.search?.query).toMatch(/rezerwacji wizyt/);

    const answer = await ai.generateJson({
      prompt: "ROZMOWA:\n...\n\nZNALEZIONE PROJEKTY:\n- id: p1\n  tytuł: A\n- id: p2\n  tytuł: B",
      schema: chatAnswerSchema,
      task: "chat_answer",
    });
    expect(answer.picks.map((pick) => pick.id)).toEqual(["p1", "p2"]);
  });
});
