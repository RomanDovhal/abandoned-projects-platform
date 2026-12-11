import { describe, expect, it } from "vitest";
import { fieldA11y, fieldErrorMessage } from "@/features/forms/field-errors";

describe("fieldErrorMessage", () => {
  it("returns the error for the field itself", () => {
    expect(fieldErrorMessage({ title: "Za krótki" }, "title")).toBe("Za krótki");
  });

  it("matches nested paths of the field", () => {
    expect(fieldErrorMessage({ "tags.2": "Za długi tag" }, "tags")).toBe("Za długi tag");
  });

  it("does not match a different field with the same prefix", () => {
    expect(fieldErrorMessage({ tagsExtra: "Błąd" }, "tags")).toBeUndefined();
  });
});

describe("fieldA11y", () => {
  const a11y = fieldA11y("form", { summary: "Wymagane" });

  it("builds stable ids from the form id", () => {
    expect(a11y.id("title")).toBe("form-title");
  });

  it("marks only fields with errors as invalid", () => {
    expect(a11y.invalid("summary")).toBe(true);
    expect(a11y.invalid("title")).toBeUndefined();
  });

  it("links the hint and the error when present", () => {
    expect(a11y.describedBy("summary", true)).toBe("form-summary-hint form-summary-error");
    expect(a11y.describedBy("title", true)).toBe("form-title-hint");
    expect(a11y.describedBy("title")).toBeUndefined();
  });
});
