import { Resend } from "resend";

export interface RequestNotificationInput {
  authorEmail: string;
  authorName: string | null;
  projectTitle: string;
  projectSlug: string;
  requesterName: string;
  requesterEmail: string;
  actionLabel: string;
  message: string;
}

export interface EmailSendResult {
  sent: boolean;
  mode: "resend" | "log";
  id?: string;
}

export interface EmailProvider {
  sendRequestNotification(input: RequestNotificationInput): Promise<EmailSendResult>;
}

class LogEmailProvider implements EmailProvider {
  async sendRequestNotification(input: RequestNotificationInput): Promise<EmailSendResult> {
    console.info(
      JSON.stringify({
        event: "abandoned-projects.email.fallback_log",
        projectSlug: input.projectSlug,
        actionLabel: input.actionLabel,
        hasAuthorEmail: Boolean(input.authorEmail),
      }),
    );
    return { sent: false, mode: "log" };
  }
}

class ResendEmailProvider implements EmailProvider {
  private readonly resend: Resend;
  private readonly from: string;

  constructor(apiKey: string, from: string) {
    this.resend = new Resend(apiKey);
    this.from = from;
  }

  async sendRequestNotification(input: RequestNotificationInput): Promise<EmailSendResult> {
    const appUrl = process.env.AUTH_URL ?? "http://localhost:3000";
    const inboxUrl = `${appUrl}/skrzynka`;

    const subject = `Abandoned Projects: nowe zapytanie (${input.actionLabel}) o projekt „${input.projectTitle}”`;
    const text = [
      `Cześć ${input.authorName ?? "Autorze"}!`,
      "",
      `Masz nowe zapytanie na Abandoned Projects dotyczące projektu „${input.projectTitle}”.`,
      `Tryb: ${input.actionLabel}`,
      `Nadawca: ${input.requesterName} (${input.requesterEmail})`,
      "",
      "Wiadomość:",
      input.message,
      "",
      `Otwórz skrzynkę zapytań: ${inboxUrl}`,
    ].join("\n");

    try {
      const response = await this.resend.emails.send({
        from: this.from,
        to: input.authorEmail,
        replyTo: input.requesterEmail,
        subject,
        text,
      });

      if (response.error) {
        console.warn("Resend email error:", response.error.message);
        return { sent: false, mode: "resend" };
      }

      return { sent: true, mode: "resend", id: response.data?.id };
    } catch (error) {
      console.warn("Resend email delivery failed:", error instanceof Error ? error.message : error);
      return { sent: false, mode: "resend" };
    }
  }
}

export function getEmailProvider(): EmailProvider {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "Abandoned Projects <noreply@abandoned-projects.local>";
  if (!apiKey) {
    return new LogEmailProvider();
  }
  return new ResendEmailProvider(apiKey, from);
}
