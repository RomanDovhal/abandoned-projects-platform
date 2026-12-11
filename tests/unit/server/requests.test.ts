import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, sendRequestNotification } = vi.hoisted(() => ({
  db: {
    project: { findFirst: vi.fn() },
    request: { create: vi.fn(), update: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  },
  sendRequestNotification: vi.fn(),
}));
vi.mock("@/server/db", () => ({ db }));
vi.mock("@/server/email", () => ({ getEmailProvider: () => ({ sendRequestNotification }) }));

import { createSeekerRequest, listInbox, updateInboxStatus } from "@/server/requests";

const input = {
  projectId: "p1",
  requesterName: "Anna",
  requesterEmail: "anna@example.com",
  action: "USE" as const,
  message: "Chcę użyć w swoim salonie.",
  consent: true as const,
};

const project = {
  id: "p1",
  slug: "salonbook",
  title: "SalonBook",
  owner: { email: "autor@example.com", name: "Marek" },
};

const stored = {
  id: "r1",
  status: "NEW",
  createdAt: new Date("2026-12-06T09:00:00.000Z"),
};

const inboxRow = {
  ...stored,
  requesterName: "Anna",
  requesterEmail: "anna@example.com",
  action: "USE",
  message: "Chcę użyć w swoim salonie.",
  emailNotificationSent: true,
  project: { id: "p1", slug: "salonbook", title: "SalonBook" },
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("createSeekerRequest", () => {
  it("returns null for projects that cannot receive requests", async () => {
    db.project.findFirst.mockResolvedValue(null);

    await expect(createSeekerRequest(input)).resolves.toBeNull();
    expect(db.request.create).not.toHaveBeenCalled();
  });

  it("only looks up published projects that have an owner", async () => {
    db.project.findFirst.mockResolvedValue(null);

    await createSeekerRequest(input);

    expect(db.project.findFirst.mock.calls[0]?.[0].where).toEqual({
      id: "p1",
      published: true,
      ownerId: { not: null },
    });
  });

  it("stores the request and marks it notified when the email is sent", async () => {
    db.project.findFirst.mockResolvedValue(project);
    db.request.create.mockResolvedValue(stored);
    sendRequestNotification.mockResolvedValue({ sent: true, mode: "resend" });

    const result = await createSeekerRequest(input);

    expect(result).toEqual({
      id: "r1",
      status: "NEW",
      emailNotificationSent: true,
      createdAt: "2026-12-06T09:00:00.000Z",
    });
    expect(sendRequestNotification).toHaveBeenCalledWith(
      expect.objectContaining({ authorEmail: "autor@example.com", actionLabel: "Użyj" }),
    );
    expect(db.request.update).toHaveBeenCalledWith({
      where: { id: "r1" },
      data: { emailNotificationSent: true },
    });
  });

  it("keeps the request when the email is not delivered", async () => {
    db.project.findFirst.mockResolvedValue(project);
    db.request.create.mockResolvedValue(stored);
    sendRequestNotification.mockResolvedValue({ sent: false, mode: "log" });

    const result = await createSeekerRequest(input);

    expect(result?.emailNotificationSent).toBe(false);
    expect(db.request.update).not.toHaveBeenCalled();
  });

  it("skips the email when the author has no address", async () => {
    db.project.findFirst.mockResolvedValue({ ...project, owner: { email: null, name: null } });
    db.request.create.mockResolvedValue(stored);

    const result = await createSeekerRequest(input);

    expect(result?.emailNotificationSent).toBe(false);
    expect(sendRequestNotification).not.toHaveBeenCalled();
  });
});

describe("author inbox", () => {
  it("lists only the author's requests, optionally filtered by status", async () => {
    db.request.findMany.mockResolvedValue([inboxRow]);

    const items = await listInbox("u1", "NEW");

    expect(db.request.findMany.mock.calls[0]?.[0].where).toEqual({
      project: { ownerId: "u1" },
      status: "NEW",
    });
    expect(items).toEqual([
      expect.objectContaining({
        id: "r1",
        projectSlug: "salonbook",
        requesterEmail: "anna@example.com",
        createdAt: "2026-12-06T09:00:00.000Z",
      }),
    ]);
  });

  it("refuses to update a request on someone else's project", async () => {
    db.request.findFirst.mockResolvedValue(null);

    await expect(updateInboxStatus("u2", "r1", "ACCEPTED")).resolves.toBeNull();
    expect(db.request.update).not.toHaveBeenCalled();
  });

  it("updates the status of the author's own request", async () => {
    db.request.findFirst.mockResolvedValue({ id: "r1" });
    db.request.update.mockResolvedValue({ ...inboxRow, status: "ACCEPTED" });

    const item = await updateInboxStatus("u1", "r1", "ACCEPTED");

    expect(item?.status).toBe("ACCEPTED");
    expect(db.request.update.mock.calls[0]?.[0].data).toEqual({ status: "ACCEPTED" });
  });
});
