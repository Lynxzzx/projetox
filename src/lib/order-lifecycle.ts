import { prisma } from "./prisma";
import { notifyNewPaidOrder } from "./notifications";

/**
 * Idempotently marks an order as PAID and dispatches post-sale notifications
 * exactly once (unless forceNotify is true).
 */
export async function markOrderPaidAndNotify(
  orderId: number,
  options?: { forceNotify?: boolean; cardBrand?: string; cardLast4?: string }
) {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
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
      include: { items: true },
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
      include: { items: true },
    });
  }

  return updated;
}
