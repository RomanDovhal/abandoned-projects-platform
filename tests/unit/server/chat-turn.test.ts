import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatMessage, ProjectSummary } from "@/server/api-types";

const { generateJson, searchCatalogue, discovery } = vi.hoisted(() => ({
  generateJson: vi.fn(),
  searchCatalogue: vi.fn(),
  discovery: { discoverOnGitHub: vi.fn(), isGitHubDiscoveryEnabled: vi.fn() },
}));
vi.mock("@/server/ai", () => ({ getAiProvider: () => ({ name: "mock", generateJson }) }));
vi.mock("@/server/matching", () => ({ searchCatalogue }));
vi.mock("@/server/discovery", () => discovery);
vi.mock("@/server/db", () => ({ db: {} }));

import { runChatTurn } from "@/server/assistant";
import { toProjectSummary } from "@/server/projects";
import { projectRow } from "../fixtures/project-row";

const summary = (overrides: Partial<ProjectSummary> = {}): ProjectSummary => ({
  ...toProjectSummary(projectRow),
  ...overrides,
});

const longNeed = "Prowadzę mały salon fryzjerski i potrzebuję kalendarza wizyt dla klientów.";
const user = (content: string): ChatMessage => ({ role: "user", content });

/** Plans a search on the first AI call and answers with the given picks on the second. */
function planSearch(search: Record<string, unknown>, picks: { id: string; reason: string }[] = []) {
  generateJson
    .mockResolvedValueOnce({ reply: "", search: { query: longNeed, ...search }, suggestions: [] })
    .mockResolvedValueOnce({ reply: "Mam coś dla Ciebie.", picks, suggestions: ["Pokaż więcej"] });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  discovery.isGitHubDiscoveryEnabled.mockReturnValue(false);
});

describe("runChatTurn — asking", () => {
  it("returns the assistant's question without searching", async () => {
    generateJson.mockResolvedValue({
      reply: "Do czego ma służyć narzędzie?",
      search: null,
      suggestions: ["Prowadzę salon"],
    });

    const response = await runChatTurn([user("Cześć")]);

    expect(response).toMatchObject({ reply: "Do czego ma służyć narzędzie?", criteria: null });
    expect(response.suggestions).toEqual(["Prowadzę salon"]);
    expect(searchCatalogue).not.toHaveBeenCalled();
  });

  it("asks for more detail when the AI fails and the user said little", async () => {
    generateJson.mockRejectedValue(new Error("quota"));

    const response = await runChatTurn([user("Szukam czegoś")]);

    expect(response.reply).toContain("Opowiedz");
    expect(response.picks).toEqual([]);
  });

  it("stops asking and searches after three user messages", async () => {
    generateJson
      .mockResolvedValueOnce({ reply: "A jeszcze?", search: null, suggestions: [] })
      .mockResolvedValueOnce({ reply: "", picks: [], suggestions: [] });
    searchCatalogue.mockResolvedValue([]);

    await runChatTurn([user("Mam salon."), user("Fryzjerski."), user(longNeed)]);

    expect(searchCatalogue).toHaveBeenCalled();
  });
});

describe("runChatTurn — searching", () => {
  it("returns only picks that point at projects really found", async () => {
    planSearch({}, [
      { id: "p1", reason: "Ma kalendarz wizyt." },
      { id: "invented", reason: "Nie istnieje." },
    ]);
    searchCatalogue.mockResolvedValue([{ project: summary(), score: 0.9 }]);

    const response = await runChatTurn([user(longNeed)]);

    expect(response.picks).toEqual([
      expect.objectContaining({ reason: "Ma kalendarz wizyt.", score: 0.9 }),
    ]);
    expect(response.offerNeed).toBe(false);
    expect(response.criteria?.query).toBe(longNeed);
  });

  it("retries without category and audience when the narrow search finds nothing", async () => {
    planSearch({ category: "kalendarze", audience: "uroda" });
    searchCatalogue
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ project: summary(), score: 0.8 }]);

    const response = await runChatTurn([user(longNeed)]);

    expect(searchCatalogue).toHaveBeenCalledTimes(2);
    expect(searchCatalogue.mock.calls[1]?.[1]).toEqual({});
    expect(response.picks).toHaveLength(1);
  });

  it("offers the Needs Board when nothing is found anywhere", async () => {
    generateJson.mockResolvedValueOnce({
      reply: "",
      search: { query: longNeed, readiness: "READY", commercial: true },
      suggestions: [],
    });
    searchCatalogue.mockResolvedValue([]);

    const response = await runChatTurn([user(longNeed)]);

    expect(response.offerNeed).toBe(true);
    expect(response.suggestions).toEqual(
      expect.arrayContaining(["Może być do dokończenia", "Nie muszę używać w firmie"]),
    );
  });

  it("flags projects that need finishing when nothing meets the readiness wish", async () => {
    planSearch({ readiness: "READY" });
    searchCatalogue.mockResolvedValue([
      { project: summary({ readiness: "PROTOTYPE" }), score: 0.8 },
    ]);

    await runChatTurn([user(longNeed)]);

    expect(generateJson.mock.calls[1]?.[0].prompt).toContain("UWAGA");
  });

  it("falls back to the best hits when writing the answer fails", async () => {
    generateJson
      .mockResolvedValueOnce({ reply: "", search: { query: longNeed }, suggestions: [] })
      .mockRejectedValueOnce(new Error("quota"));
    searchCatalogue.mockResolvedValue([{ project: summary(), score: 0.9 }]);

    const response = await runChatTurn([user(longNeed)]);

    expect(response.reply).toContain("Oto projekty");
    expect(response.picks).toHaveLength(1);
  });
});

describe("runChatTurn — GitHub", () => {
  it("searches GitHub when the catalogue has nothing and respects the business-use wish", async () => {
    discovery.isGitHubDiscoveryEnabled.mockReturnValue(true);
    planSearch({ commercial: true });
    searchCatalogue.mockResolvedValue([]);
    discovery.discoverOnGitHub.mockResolvedValue({
      matches: [
        { project: summary({ id: "gh1", licence: "MIT" }), score: 0.8 },
        { project: summary({ id: "gh2", licence: "CC-BY-NC-4.0" }), score: 0.79 },
      ],
    });

    const response = await runChatTurn([user(longNeed)]);

    const prompt = String(generateJson.mock.calls[1]?.[0].prompt);
    expect(prompt).toContain("id: gh1");
    expect(prompt).not.toContain("id: gh2");
    expect(response.foundOnGitHub).toBe(true);
  });
});
