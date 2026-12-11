import { describe, expect, it } from "vitest";
import { z } from "zod";
import { isDemoLoginEnabled, isGitHubOAuthConfigured } from "@/server/demo-login";
import { jsonError, readJsonBody, validationError, zodFieldErrors } from "@/server/http";

describe("zodFieldErrors", () => {
  it("keeps the first Polish message per field path", () => {
    const schema = z.object({
      name: z.string().min(2, "Podaj swoje imię."),
      tags: z.array(z.string().min(1, "Pusty tag.")),
    });
    const result = schema.safeParse({ name: "", tags: ["ok", ""] });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(zodFieldErrors(result.error)).toEqual({
        name: "Podaj swoje imię.",
        "tags.1": "Pusty tag.",
      });
    }
  });
});

describe("demo login guard", () => {
  it("is off unless DEMO_LOGIN=true", () => {
    expect(isDemoLoginEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(isDemoLoginEnabled({ NODE_ENV: "development", DEMO_LOGIN: "true" })).toBe(true);
  });

  it("can never be enabled in a production build", () => {
    expect(isDemoLoginEnabled({ NODE_ENV: "production", DEMO_LOGIN: "true" })).toBe(false);
  });

  it("detects whether GitHub OAuth credentials are configured", () => {
    expect(isGitHubOAuthConfigured({ AUTH_GITHUB_ID: "id", AUTH_GITHUB_SECRET: "secret" })).toBe(
      true,
    );
    expect(isGitHubOAuthConfigured({ AUTH_GITHUB_ID: "id", AUTH_GITHUB_SECRET: " " })).toBe(false);
  });
});

describe("API error responses", () => {
  it("returns the first field message as the error, with all fields in the details", async () => {
    const result = z
      .object({ title: z.string().min(5, "Za krótki tytuł.") })
      .safeParse({ title: "" });
    if (result.success) throw new Error("expected a validation error");

    const response = validationError(result.error);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Za krótki tytuł.",
      details: { fields: { title: "Za krótki tytuł." } },
    });
  });

  it("omits details when there are none", async () => {
    const response = jsonError(404, "Nie znaleziono zasobu.");

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Nie znaleziono zasobu." });
  });

  it("reads a JSON body and returns undefined for malformed JSON", async () => {
    const post = (body: string) => new Request("http://localhost/api", { method: "POST", body });

    await expect(readJsonBody(post('{"a":1}'))).resolves.toEqual({ a: 1 });
    await expect(readJsonBody(post("{oops"))).resolves.toBeUndefined();
  });
});
