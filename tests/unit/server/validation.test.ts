import { describe, expect, it } from "vitest";
import {
  createNeedResponseSchema,
  createNeedSchema,
  createRequestSchema,
  slugify,
} from "@/server/validation";

describe("shared validation schemas", () => {
  it("requires explicit consent on seeker requests", () => {
    const invalid = createRequestSchema.safeParse({
      projectId: "proj_1",
      requesterName: "Anna",
      requesterEmail: "anna@salon.pl",
      action: "CO_DEVELOP",
      message: "Chętnie dopracujemy razem przypomnienia SMS.",
      consent: false,
    });
    expect(invalid.success).toBe(false);

    const valid = createRequestSchema.safeParse({
      projectId: "proj_1",
      requesterName: "Anna",
      requesterEmail: "anna@salon.pl",
      action: "CO_DEVELOP",
      message: "Chętnie dopracujemy razem przypomnienia SMS.",
      consent: true,
    });
    expect(valid.success).toBe(true);
  });

  it("accepts anonymous needs with or without optional contact email", () => {
    const withoutEmail = createNeedSchema.safeParse({
      title: "Kalendarz dla domu kultury",
      description: "Potrzebujemy prostego grafiku rezerwacji trzech sal warsztatowych.",
      contactEmail: "",
    });
    expect(withoutEmail.success).toBe(true);
    if (withoutEmail.success) {
      expect(withoutEmail.data.contactEmail).toBeUndefined();
    }
  });

  it("requires projectId or repoUrl when responding to a need", () => {
    const missingRef = createNeedResponseSchema.safeParse({
      message: "Mam gotowe rozwiązanie, chętnie pomogę je uruchomić.",
    });
    expect(missingRef.success).toBe(false);

    const withRepo = createNeedResponseSchema.safeParse({
      repoUrl: "https://github.com/marek-dev/terminarz-studio",
      message: "Mam gotowe rozwiązanie, chętnie pomogę je uruchomić.",
    });
    expect(withRepo.success).toBe(true);
  });

  it("slugifies Polish titles cleanly", () => {
    expect(slugify("Łapka — Schronisko Zwierząt & Adopcje")).toBe(
      "lapka-schronisko-zwierzat-adopcje",
    );
  });
});
