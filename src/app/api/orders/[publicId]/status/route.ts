import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkPixTransaction, isDemoMode } from "@/lib/misticpay";
import { markOrderPaidAndNotify } from "@/lib/order-lifecycle";
import { resolveTrackingCode } from "@/lib/customer-auth";
import { formatOrderNumber } from "@/lib/format";
import { buildPurchaseEventId } from "@/lib/meta-capi";
import { enqueueAndDispatchMetaPurchase } from "@/lib/meta-outbox";

const BROWSER_PURCHASE_WINDOW_MS = 30 * 60 * 1000;

export async function GET(
  _request: Request,
  context: { params: Promise<{ publicId: string }> }
) {
  try {
    const { publicId } = await context.params;
    let order = await prisma.order.findUnique({
      where: { publicId },
      include: { items: true, user: { select: { email: true } } },
    });

    if (!order) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }

    // Fallback check against MisticPay API if webhook hasn't arrived yet
    if (
      order.paymentMethod === "PIX" &&
      order.paymentStatus === "PENDING" &&
      order.misticPayTxId &&
      !isDemoMode()
    ) {
      const remote = await checkPixTransaction(order.misticPayTxId);
      if (remote?.isPaid) {
        const refreshed = await markOrderPaidAndNotify(order.id);
        if (refreshed) order = refreshed;
      }
    }

    // Opportunistic non-blocking recovery if an already-PAID order still has a due outbox event
    if (
      order.paymentStatus === "PAID" &&
      order.marketingConsent === true &&
      !order.metaPurchaseSentAt
    ) {
      void enqueueAndDispatchMetaPurchase(order).catch(() => {});
    }

    const canTrackBrowserPurchase = Boolean(
      order.paymentStatus === "PAID" &&
        order.marketingConsent === true &&
        !order.metaBrowserPurchaseTrackedAt &&
        order.paidAt &&
        Date.now() - order.paidAt.getTime() <= BROWSER_PURCHASE_WINDOW_MS
    );

    return NextResponse.json({
      publicId: order.publicId,
      orderNumber: formatOrderNumber(order.orderSeq),
      trackingCode: resolveTrackingCode(order),
      customerName: order.customerName,
      neighborhood: order.neighborhood,
      street: order.street,
      number: order.number,
      complement: order.complement,
      city: order.city,
      state: order.state,
      reference: order.reference,
      subtotalCents: order.subtotalCents,
      deliveryFeeCents: order.deliveryFeeCents,
      totalCents: order.totalCents,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      cardBrand: order.cardBrand,
      cardLast4: order.cardLast4,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      marketingConsent: order.marketingConsent === true,
      metaPurchaseEventId:
        order.metaPurchaseEventId || buildPurchaseEventId(order.publicId),
      canTrackBrowserPurchase,
      items: order.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        totalPriceCents: item.totalPriceCents,
        flavorVariant: item.flavorVariant,
        energyDrink: item.energyDrink,
        iceFlavor: item.iceFlavor,
        addonsJson: item.addonsJson,
        notes: item.notes,
      })),
    });
  } catch (err) {
    console.error("[GET /api/orders/[publicId]/status]", err);
    return NextResponse.json({ error: "Erro ao consultar pedido." }, { status: 500 });
  }
}
