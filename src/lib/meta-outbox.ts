import crypto from "crypto";
import { prisma } from "./prisma";
import {
  buildPurchaseEventId,
  sendMetaPurchaseEvent,
  type MetaCapiOrderInput,
  type MetaCapiSendDeps,
  type MetaCapiSendResult,
} from "./meta-capi";

const STALE_LOCK_MS = 2 * 60 * 1000;
const BROWSER_PURCHASE_WINDOW_MS = 30 * 60 * 1000;
const BACKOFF_SCHEDULE_MS = [
  30_000,
  120_000,
  300_000,
  900_000,
  1_800_000,
  3_600_000,
  7_200_000,
];

export type OutboxDispatchStatus =
  | "SENT"
  | "PENDING"
  | "FAILED"
  | "ALREADY_SENT"
  | "LOCKED_OR_NOT_DUE"
  | "NOT_PAID"
  | "SKIPPED_NO_CONSENT"
  | "SKIPPED_HISTORICAL";

export interface OutboxOrderRecord extends MetaCapiOrderInput {
  metaPurchaseEventId?: string | null;
  metaPurchaseSentAt?: Date | null;
}

export interface OutboxRow {
  id: string;
  eventId: string;
  orderId: string;
  orderPublicId: string;
  eventName: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lockedAt: Date | null;
  lockedBy: string | null;
  lastError: string | null;
  metaEventsReceived: number | null;
  metaFbtraceId: string | null;
  sentAt: Date | null;
}

export interface OutboxDbAdapter {
  metaConversionOutbox: {
    findUnique: (args: { where: { eventId: string } }) => Promise<OutboxRow | null>;
    findMany: (args: {
      where: Record<string, unknown>;
      take: number;
      orderBy: Record<string, "asc" | "desc">;
    }) => Promise<OutboxRow[]>;
    create: (args: { data: Record<string, unknown> }) => Promise<OutboxRow>;
    updateMany: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<{ count: number }>;
  };
  order: {
    findUnique: (args: {
      where: { id: string };
      include: { items: true; user: { select: { email: true } } };
    }) => Promise<OutboxOrderRecord | null>;
    update: (args: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => Promise<unknown>;
    updateMany: (args: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => Promise<{ count: number }>;
  };
}

export interface MetaOutboxDeps {
  db?: OutboxDbAdapter;
  sender?: (
    order: MetaCapiOrderInput,
    deps?: MetaCapiSendDeps
  ) => Promise<MetaCapiSendResult>;
  now?: () => Date;
  capiDeps?: MetaCapiSendDeps;
}

export function computeBackoffMs(attempts: number): number {
  const index = Math.max(
    0,
    Math.min(BACKOFF_SCHEDULE_MS.length - 1, attempts - 1)
  );
  return BACKOFF_SCHEDULE_MS[index];
}

function isDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return code === "P2002" || code === 11000;
}

function defaultDb(): OutboxDbAdapter {
  return prisma as unknown as OutboxDbAdapter;
}

async function ensureOutboxRow(
  db: OutboxDbAdapter,
  order: OutboxOrderRecord,
  eventId: string,
  status: "PENDING" | "SKIPPED_NO_CONSENT",
  now: Date
): Promise<OutboxRow | null> {
  const existing = await db.metaConversionOutbox.findUnique({
    where: { eventId },
  });
  if (existing) {
    return existing;
  }

  try {
    return await db.metaConversionOutbox.create({
      data: {
        eventId,
        orderId: order.id,
        orderPublicId: order.publicId,
        eventName: "Purchase",
        status,
        attempts: 0,
        maxAttempts: 8,
        nextAttemptAt: now,
        lastError: null,
        lockedAt: null,
        lockedBy: null,
        metaEventsReceived: null,
        metaFbtraceId: null,
        sentAt: null,
      },
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return db.metaConversionOutbox.findUnique({ where: { eventId } });
    }
    throw err;
  }
}

async function attemptDeliverOutboxEvent(
  db: OutboxDbAdapter,
  eventId: string,
  order: OutboxOrderRecord,
  deps?: MetaOutboxDeps
): Promise<{ status: OutboxDispatchStatus; eventId: string; error?: string }> {
  const now = deps?.now ? deps.now() : new Date();
  const staleCutoff = new Date(now.getTime() - STALE_LOCK_MS);
  const lockToken = crypto.randomUUID();

  const claimed = await db.metaConversionOutbox.updateMany({
    where: {
      eventId,
      OR: [
        { status: "PENDING", nextAttemptAt: { lte: now } },
        { status: "PROCESSING", lockedAt: { lte: staleCutoff } },
      ],
    },
    data: {
      status: "PROCESSING",
      lockedAt: now,
      lockedBy: lockToken,
      attempts: { increment: 1 },
    },
  });

  if (claimed.count !== 1) {
    const current = await db.metaConversionOutbox.findUnique({
      where: { eventId },
    });
    if (current?.status === "SENT") {
      return { status: "ALREADY_SENT", eventId };
    }
    if (current?.status === "SKIPPED_NO_CONSENT") {
      return { status: "SKIPPED_NO_CONSENT", eventId };
    }
    return { status: "LOCKED_OR_NOT_DUE", eventId };
  }

  const sender = deps?.sender ?? sendMetaPurchaseEvent;
  const result = await sender(order, deps?.capiDeps);
  const finishedAt = deps?.now ? deps.now() : new Date();

  if (result.ok) {
    await db.metaConversionOutbox.updateMany({
      where: { eventId, lockedBy: lockToken },
      data: {
        status: "SENT",
        sentAt: finishedAt,
        lockedAt: null,
        lockedBy: null,
        lastError: null,
        metaEventsReceived: result.eventsReceived ?? 1,
        metaFbtraceId: result.fbtraceId ?? null,
      },
    });
    await db.order.update({
      where: { id: order.id },
      data: {
        metaPurchaseEventId: eventId,
        metaPurchaseSentAt: finishedAt,
      },
    });
    return { status: "SENT", eventId };
  }

  const current = await db.metaConversionOutbox.findUnique({
    where: { eventId },
  });
  const attempts = current?.attempts ?? 1;
  const maxAttempts = current?.maxAttempts ?? 8;
  const shouldRetry = result.retryable && attempts < maxAttempts;
  const nextStatus = shouldRetry ? "PENDING" : "FAILED";
  const nextAttemptAt = new Date(
    finishedAt.getTime() + computeBackoffMs(attempts)
  );

  await db.metaConversionOutbox.updateMany({
    where: { eventId, lockedBy: lockToken },
    data: {
      status: nextStatus,
      nextAttemptAt,
      lockedAt: null,
      lockedBy: null,
      lastError: result.sanitizedError ?? "Meta CAPI error",
      metaFbtraceId: result.fbtraceId ?? null,
    },
  });

  return {
    status: nextStatus,
    eventId,
    error: result.sanitizedError,
  };
}

/**
 * Idempotently enqueues and attempts delivery of a paid order's Purchase event
 * to Meta Conversions API. Safe under repeated and concurrent calls.
 * Never sends historical orders (marketingConsent == null) or refused orders (false).
 */
export async function enqueueAndDispatchMetaPurchase(
  order: OutboxOrderRecord,
  deps?: MetaOutboxDeps
): Promise<{ status: OutboxDispatchStatus; eventId: string; error?: string }> {
  const db = deps?.db ?? defaultDb();
  const eventId = order.metaPurchaseEventId || buildPurchaseEventId(order.publicId);
  const now = deps?.now ? deps.now() : new Date();

  if (order.paymentStatus !== "PAID") {
    return { status: "NOT_PAID", eventId };
  }

  // Legacy/historical orders created before consent tracking must NOT be auto-sent
  if (order.marketingConsent === null || order.marketingConsent === undefined) {
    return { status: "SKIPPED_HISTORICAL", eventId };
  }

  if (order.marketingConsent === false) {
    await ensureOutboxRow(db, order, eventId, "SKIPPED_NO_CONSENT", now);
    return { status: "SKIPPED_NO_CONSENT", eventId };
  }

  if (order.metaPurchaseSentAt) {
    return { status: "ALREADY_SENT", eventId };
  }

  const row = await ensureOutboxRow(db, order, eventId, "PENDING", now);
  if (row?.status === "SENT") {
    return { status: "ALREADY_SENT", eventId };
  }
  if (row?.status === "SKIPPED_NO_CONSENT") {
    return { status: "SKIPPED_NO_CONSENT", eventId };
  }

  return attemptDeliverOutboxEvent(db, eventId, order, deps);
}

/**
 * Processes ONLY existing durable outbox rows that are due for retry or stale-locked.
 * Never sweeps historical orders without outbox records.
 */
export async function processPendingMetaOutbox(
  options?: { limit?: number },
  deps?: MetaOutboxDeps
): Promise<{
  scanned: number;
  sent: number;
  pending: number;
  failed: number;
  skipped: number;
}> {
  const db = deps?.db ?? defaultDb();
  const now = deps?.now ? deps.now() : new Date();
  const staleCutoff = new Date(now.getTime() - STALE_LOCK_MS);
  const limit = Math.min(100, Math.max(1, options?.limit ?? 25));

  const dueRows = await db.metaConversionOutbox.findMany({
    where: {
      OR: [
        { status: "PENDING", nextAttemptAt: { lte: now } },
        { status: "PROCESSING", lockedAt: { lte: staleCutoff } },
      ],
    },
    take: limit,
    orderBy: { nextAttemptAt: "asc" },
  });

  const summary = {
    scanned: dueRows.length,
    sent: 0,
    pending: 0,
    failed: 0,
    skipped: 0,
  };

  for (const row of dueRows) {
    const order = await db.order.findUnique({
      where: { id: row.orderId },
      include: { items: true, user: { select: { email: true } } },
    });

    if (
      !order ||
      order.paymentStatus !== "PAID" ||
      order.marketingConsent !== true ||
      order.metaPurchaseSentAt
    ) {
      summary.skipped += 1;
      continue;
    }

    const res = await attemptDeliverOutboxEvent(db, row.eventId, order, deps);
    if (res.status === "SENT") summary.sent += 1;
    else if (res.status === "PENDING" || res.status === "LOCKED_OR_NOT_DUE") {
      summary.pending += 1;
    } else if (res.status === "FAILED") summary.failed += 1;
    else summary.skipped += 1;
  }

  return summary;
}

/**
 * Atomically claims the right to fire the browser Pixel Purchase event once per order,
 * preventing duplicate fires across refreshes, new tabs, or revisiting old orders.
 */
export async function claimBrowserPurchaseTracking(
  publicId: string,
  deps?: Pick<MetaOutboxDeps, "db" | "now">
): Promise<{ shouldTrack: boolean; eventId: string }> {
  const db = deps?.db ?? defaultDb();
  const now = deps?.now ? deps.now() : new Date();
  const recentCutoff = new Date(now.getTime() - BROWSER_PURCHASE_WINDOW_MS);
  const eventId = buildPurchaseEventId(publicId);

  const result = await db.order.updateMany({
    where: {
      publicId,
      paymentStatus: "PAID",
      marketingConsent: true,
      metaBrowserPurchaseTrackedAt: null,
      paidAt: { gte: recentCutoff },
    },
    data: {
      metaBrowserPurchaseTrackedAt: now,
    },
  });

  return { shouldTrack: result.count === 1, eventId };
}
