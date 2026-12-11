import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import type { CreateRequestResponse, InboxItem, RequestStatusValue } from "./api-types";
import { db } from "./db";
import { getEmailProvider } from "./email";
import type { createRequestSchema } from "./validation";

/** Polish action labels used in notification emails (mirrors `pl.requestActions`). */
export const REQUEST_ACTION_LABELS = {
  USE: "Użyj",
  CO_DEVELOP: "Rozwijaj wspólnie",
  TAKE_OVER: "Przejmij opiekę",
} as const;

const inboxInclude = {
  project: { select: { id: true, slug: true, title: true } },
} satisfies Prisma.RequestInclude;

type RequestWithProject = Prisma.RequestGetPayload<{ include: typeof inboxInclude }>;

/** Author-only view of a request: the only place the requester's email is exposed. */
export function toInboxItem(request: RequestWithProject): InboxItem {
  return {
    id: request.id,
    projectId: request.project.id,
    projectSlug: request.project.slug,
    projectTitle: request.project.title,
    requesterName: request.requesterName,
    requesterEmail: request.requesterEmail,
    action: request.action,
    message: request.message,
    status: request.status,
    emailNotificationSent: request.emailNotificationSent,
    createdAt: request.createdAt.toISOString(),
  };
}

export type CreateRequestInput = z.infer<typeof createRequestSchema>;

/**
 * Stores a seeker request and notifies the author by email on a best-effort basis:
 * a failed or unconfigured email never fails the request (D-07).
 * Returns `null` when the project does not exist, is unpublished, or was harvested from GitHub
 * (its author is not on Abandoned Projects, so there is nobody to receive the request).
 */
export async function createSeekerRequest(
  input: CreateRequestInput,
): Promise<CreateRequestResponse | null> {
  const project = await db.project.findFirst({
    where: { id: input.projectId, published: true, ownerId: { not: null } },
    select: {
      id: true,
      slug: true,
      title: true,
      owner: { select: { email: true, name: true } },
    },
  });
  if (!project?.owner) return null;
  const owner = project.owner;

  const created = await db.request.create({
    data: {
      projectId: project.id,
      requesterName: input.requesterName,
      requesterEmail: input.requesterEmail,
      action: input.action,
      message: input.message,
      consent: input.consent,
    },
  });

  let emailNotificationSent = false;
  if (owner.email) {
    const result = await getEmailProvider().sendRequestNotification({
      authorEmail: owner.email,
      authorName: owner.name,
      projectTitle: project.title,
      projectSlug: project.slug,
      requesterName: input.requesterName,
      requesterEmail: input.requesterEmail,
      actionLabel: REQUEST_ACTION_LABELS[input.action],
      message: input.message,
    });
    emailNotificationSent = result.sent;
    if (emailNotificationSent) {
      await db.request.update({
        where: { id: created.id },
        data: { emailNotificationSent: true },
      });
    }
  }

  return {
    id: created.id,
    status: created.status,
    emailNotificationSent,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function listInbox(
  ownerId: string,
  status?: RequestStatusValue,
): Promise<InboxItem[]> {
  const rows = await db.request.findMany({
    where: { project: { ownerId }, ...(status ? { status } : {}) },
    include: inboxInclude,
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toInboxItem);
}

/** Updates a request's status only if it belongs to one of the author's projects. */
export async function updateInboxStatus(
  ownerId: string,
  requestId: string,
  status: RequestStatusValue,
): Promise<InboxItem | null> {
  const owned = await db.request.findFirst({
    where: { id: requestId, project: { ownerId } },
    select: { id: true },
  });
  if (!owned) return null;
  const updated = await db.request.update({
    where: { id: owned.id },
    data: { status },
    include: inboxInclude,
  });
  return toInboxItem(updated);
}
