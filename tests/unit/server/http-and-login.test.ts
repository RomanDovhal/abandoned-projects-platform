import { describe, expect, it } from "vitest";
import { z } from "zod";
import { isDemoLoginEnabled, isGitHubOAuthConfigured } from "@/server/demo-login";
import { zodFieldErrors } from "@/server/http";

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
