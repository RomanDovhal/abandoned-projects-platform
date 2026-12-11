import { describe, expect, it } from "vitest";
import { toPublicNeed } from "@/server/needs";
import { REQUEST_ACTION_LABELS, toInboxItem } from "@/server/requests";

describe("D-02 privacy: needs board", () => {
  it("never exposes a need's contact email, even if the row carries one", () => {
    const row = {
      id: "n1",
      title: "Rezerwacja sali",
      description: "Potrzebujemy kalendarza rezerwacji sali.",
      tags: ["rezerwacje"],
      subcategories: ["rezerwacje-sal"],
      audiences: ["kultura"],
      status: "OPEN" as const,
      createdAt: new Date("2026-12-05T10:00:00.000Z"),
      contactEmail: "secret@example.com",
      responses: [
        {
          id: "r1",
          message: "Mam gotowy kalendarz.",
          repoUrl: "https://github.com/a/b",
          createdAt: new Date("2026-12-05T11:00:00.000Z"),
          author: { id: "u1", name: "Marek", githubLogin: "marek-dev", image: null },
          project: { slug: "hidden", title: "Ukryty", published: false },
        },
      ],
    };
    const need = toPublicNeed(row);
    expect(JSON.stringify(need)).not.toContain("secret@example.com");
    expect(need.responseCount).toBe(1);
    // Responses linking an unpublished project do not leak its slug/title.
    expect(need.responses[0]?.projectSlug).toBeNull();
    expect(need.responses[0]?.repoUrl).toBe("https://github.com/a/b");
  });
});

describe("author inbox", () => {
  it("maps requests with project context for the author view", () => {
    const item = toInboxItem({
      id: "q1",
      projectId: "p1",
      requesterName: "Anna",
      requesterEmail: "anna@salon.pl",
      action: "CO_DEVELOP",
      message: "Chętnie rozwinę przypomnienia SMS.",
      consent: true,
      status: "NEW",
      emailNotificationSent: false,
      createdAt: new Date("2026-12-05T10:00:00.000Z"),
      updatedAt: new Date("2026-12-05T10:00:00.000Z"),
      project: { id: "p1", slug: "salonbook", title: "SalonBook" },
    });
    expect(item).toMatchObject({
      projectSlug: "salonbook",
      projectTitle: "SalonBook",
      requesterEmail: "anna@salon.pl",
      createdAt: "2026-12-05T10:00:00.000Z",
    });
    expect("consent" in item).toBe(false);
  });

  it("labels every handover action in Polish for notification emails", () => {
    expect(REQUEST_ACTION_LABELS).toEqual({
      USE: "Użyj",
      CO_DEVELOP: "Rozwijaj wspólnie",
      TAKE_OVER: "Przejmij opiekę",
    });
  });
});
