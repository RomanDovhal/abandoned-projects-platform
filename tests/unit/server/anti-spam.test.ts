import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  enforceAnonymousGuard,
  extractClientIp,
  isHoneypotTripped,
  resetRateLimitStore,
} from "@/server/security/anti-spam";

describe("anti-spam security guard", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("detects filled honeypot fields", () => {
    expect(isHoneypotTripped("")).toBe(false);
    expect(isHoneypotTripped("   ")).toBe(false);
    expect(isHoneypotTripped(undefined)).toBe(false);
    expect(isHoneypotTripped("https://spam.example")).toBe(true);
  });

  it("extracts client IP from x-forwarded-for or x-real-ip", () => {
    const forwarded = new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
    expect(extractClientIp(forwarded)).toBe("203.0.113.10");

    const realIp = new Headers({ "x-real-ip": "198.51.100.42" });
    expect(extractClientIp(realIp)).toBe("198.51.100.42");

    expect(extractClientIp(new Headers())).toBe("127.0.0.1");
  });

  it("enforces per-IP rate limits and rejects honeypot submissions", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.55" });

    const honeypotResult = enforceAnonymousGuard(headers, "requests", "bot-filled", {
      limit: 2,
      windowMs: 60_000,
    });
    expect(honeypotResult.ok).toBe(false);
    if (!honeypotResult.ok) {
      expect(honeypotResult.status).toBe(400);
    }

    expect(enforceAnonymousGuard(headers, "requests", "", { limit: 2, windowMs: 60_000 }).ok).toBe(
      true,
    );
    expect(enforceAnonymousGuard(headers, "requests", "", { limit: 2, windowMs: 60_000 }).ok).toBe(
      true,
    );

    const limited = enforceAnonymousGuard(headers, "requests", "", { limit: 2, windowMs: 60_000 });
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.status).toBe(429);
    }
  });

  it("resets window after expiry", () => {
    const now = 1_000_000;
    expect(checkRateLimit("needs:1.2.3.4", { limit: 1, windowMs: 1_000 }, now).allowed).toBe(true);
    expect(checkRateLimit("needs:1.2.3.4", { limit: 1, windowMs: 1_000 }, now + 500).allowed).toBe(
      false,
    );
    expect(
      checkRateLimit("needs:1.2.3.4", { limit: 1, windowMs: 1_000 }, now + 1_500).allowed,
    ).toBe(true);
  });
});
