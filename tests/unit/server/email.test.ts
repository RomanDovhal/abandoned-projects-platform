import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import { getEmailProvider, type RequestNotificationInput } from "@/server/email";

const input: RequestNotificationInput = {
  authorEmail: "autor@example.com",
  authorName: "Marek",
  projectTitle: "SalonBook",
  projectSlug: "salonbook",
  requesterName: "Anna",
  requesterEmail: "anna@example.com",
  actionLabel: "Użyj",
  message: "Chcę użyć w swoim salonie.",
};

describe("getEmailProvider", () => {
  beforeEach(() => {
    send.mockReset();
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("falls back to logging when Resend is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    const result = await getEmailProvider().sendRequestNotification(input);

    expect(result).toEqual({ sent: false, mode: "log" });
    expect(send).not.toHaveBeenCalled();
    const logged = String(vi.mocked(console.info).mock.calls[0]?.[0]);
    expect(logged).not.toContain("anna@example.com");
  });

  it("sends through Resend with the requester as reply-to", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "Test <test@example.com>");
    vi.stubEnv("AUTH_URL", "https://app.example.com");
    send.mockResolvedValue({ data: { id: "email-1" }, error: null });

    const result = await getEmailProvider().sendRequestNotification(input);

    expect(result).toEqual({ sent: true, mode: "resend", id: "email-1" });
    const payload = send.mock.calls[0]?.[0];
    expect(payload).toMatchObject({
      from: "Test <test@example.com>",
      to: "autor@example.com",
      replyTo: "anna@example.com",
    });
    expect(payload.subject).toContain("SalonBook");
    expect(payload.text).toContain("https://app.example.com/skrzynka");
    expect(payload.text).toContain("Chcę użyć w swoim salonie.");
  });

  it("reports an API error as not sent", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    send.mockResolvedValue({ data: null, error: { message: "invalid recipient" } });

    await expect(getEmailProvider().sendRequestNotification(input)).resolves.toEqual({
      sent: false,
      mode: "resend",
    });
  });

  it("never throws when delivery fails", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    send.mockRejectedValue(new Error("network down"));

    await expect(getEmailProvider().sendRequestNotification(input)).resolves.toEqual({
      sent: false,
      mode: "resend",
    });
  });
});
