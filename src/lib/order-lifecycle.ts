import { prisma } from "./prisma";
import { notifyNewPaidOrder } from "./notifications";
import { enqueueAndDispatchMetaPurchase } from "./meta-outbox";

/**
 * Idempotently marks an order as PAID, dispatches post-sale notifications,
 * and enqueues/attempts the Meta CAPI Purchase event (never blocking payment confirmation).
 */
export async function markOrderPaidAndNotify(
  orderId: string,
  options?: { forceNotify?: boolean; cardBrand?: string; cardLast4?: string }
) {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: { select: { email: true } } },
  });

  if (!existing) {
    return null;
  }

  const shouldTransitionStatus = existing.paymentStatus !== "PAID";
  const shouldNotify = Boolean(options?.forceNotify) || !existing.notifiedAt;

  let updated = existing;

  if (shouldTransitionStatus) {
    const nextOrderStatus =
      existing.orderStatus === "AWAITING_PAYMENT" ? "PAID" : existing.orderStatus;
    updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: "PAID",
        orderStatus: nextOrderStatus,
        paidAt: existing.paidAt ?? new Date(),
        ...(options?.cardBrand ? { cardBrand: options.cardBrand } : {}),
        ...(options?.cardLast4 ? { cardLast4: options.cardLast4 } : {}),
      },
      include: { items: true, user: { select: { email: true } } },
    });
  }

  if (shouldNotify) {
    const { summary } = await notifyNewPaidOrder(updated);
    updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        notifiedAt: new Date(),
        notificationLog: summary,
      },
      include: { items: true, user: { select: { email: true } } },
    });
  }

  // Trigger Meta CAPI Purchase asynchronously-safe; Meta outages never block payment or notifications.
  if (
    updated.paymentStatus === "PAID" &&
    updated.marketingConsent === true &&
    !updated.metaPurchaseSentAt
  ) {
    try {
      await enqueueAndDispatchMetaPurchase(updated);
    } catch (err) {
      console.error("[order-lifecycle] meta_outbox_error", {
        orderPublicId: updated.publicId,
        error: err instanceof Error ? err.name : "UNKNOWN",
      });
    }
  }

  return updated;
}
