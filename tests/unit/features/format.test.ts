import { describe, expect, it } from "vitest";
import { parseApiError } from "@/features/api-client";
import {
  buildQuery,
  formatScore,
  parseRepoFullName,
  splitCommaList,
  splitLines,
} from "@/features/format";
import { needBoardHref } from "@/features/match/links";

describe("form helpers", () => {
  it("splits comma lists, trimming and de-duplicating case-insensitively", () => {
    expect(splitCommaList(" Rezerwacje, kalendarz,, rezerwacje ,SMS")).toEqual([
      "Rezerwacje",
      "kalendarz",
      "SMS",
    ]);
  });

  it("splits lines and strips list markers", () => {
    expect(splitLines("- Kalendarz\n\n• Kartoteka\r\n* Cennik ")).toEqual([
      "Kalendarz",
      "Kartoteka",
      "Cennik",
    ]);
  });

  it("parses GitHub repository input in several shapes", () => {
    expect(parseRepoFullName("marek-dev/salonbook")).toBe("marek-dev/salonbook");
    expect(parseRepoFullName("https://github.com/marek-dev/salonbook.git")).toBe(
      "marek-dev/salonbook",
    );
    expect(parseRepoFullName("github.com/marek-dev/salonbook/tree/main")).toBe(
      "marek-dev/salonbook",
    );
    expect(parseRepoFullName("https://gitlab.com/marek-dev/salonbook")).toBeNull();
    expect(parseRepoFullName("salonbook")).toBeNull();
    expect(parseRepoFullName("")).toBeNull();
  });

  it("formats scores as clamped percentages", () => {
    expect(formatScore(0.6465)).toBe("65%");
    expect(formatScore(1.2)).toBe("100%");
  });

  it("builds query strings without empty values", () => {
    expect(buildQuery({ tag: "rezerwacje", q: "", page: 2, mode: undefined })).toBe(
      "?tag=rezerwacje&page=2",
    );
    expect(buildQuery({})).toBe("");
  });
});

describe("match → needs board link", () => {
  it("pre-fills the Needs Board form from the suggested draft", () => {
    const href = needBoardHref({
      query: "pasieka z czujnikami",
      matched: false,
      matches: [],
      interpretation: { subcategories: [], audiences: [] },
      suggestedNeed: {
        title: "Pasieka",
        description: "pasieka z czujnikami",
        tags: [],
        subcategories: ["inwentarz"],
        audiences: ["rodziny"],
      },
    });
    expect(href).toBe(
      "/potrzeby?tytul=Pasieka&opis=pasieka+z+czujnikami&kategoria=inwentarz&dla=rodziny#nowa-potrzeba",
    );
  });
});

describe("parseApiError", () => {
  it("extracts the message and per-field errors from API error bodies", () => {
    expect(
      parseApiError(400, {
        error: "Podaj imię.",
        details: { fields: { requesterName: "Podaj imię." } },
      }),
    ).toEqual({ error: "Podaj imię.", fields: { requesterName: "Podaj imię." } });
  });

  it("falls back to a generic Polish message", () => {
    expect(parseApiError(500, null).error).toMatch(/Spróbuj ponownie/);
  });
});
