import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTrackingCode } from "@/lib/customer-auth";
import { checkPixTransaction, isDemoMode } from "@/lib/misticpay";
import { markOrderPaidAndNotify } from "@/lib/order-lifecycle";
import { formatOrderNumber } from "@/lib/format";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cleaned = decodeURIComponent(code || "").trim();
    const upper = cleaned.toUpperCase();

    if (!cleaned || cleaned.length < 4) {
      return NextResponse.json(
        { error: "Informe um código de rastreio válido." },
        { status: 400 }
      );
    }

    // Match fallback format ADG-1001 as well
    const legacyMatch = /^ADG-(\d{4,})$/.exec(upper);
    const legacyOrderSeq = legacyMatch ? Number(legacyMatch[1]) - 1000 : null;

    let order = await prisma.order.findFirst({
      where: {
        OR: [
          { trackingCode: upper },
          { publicId: cleaned },
          ...(legacyOrderSeq && legacyOrderSeq > 0
            ? [{ orderSeq: legacyOrderSeq }]
            : []),
        ],
      },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Nenhum pedido encontrado com esse código de rastreio." },
        { status: 404 }
      );
    }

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

    const firstName = order.customerName.trim().split(/\s+/)[0] || "Cliente";

    return NextResponse.json({
      publicId: order.publicId,
      orderNumber: formatOrderNumber(order.orderSeq),
      trackingCode: resolveTrackingCode(order),
      customerFirstName: firstName,
      neighborhood: order.neighborhood,
      city: order.city,
      state: order.state,
      totalCents: order.totalCents,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      cardBrand: order.cardBrand,
      cardLast4: order.cardLast4,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      items: order.items.map((item) => ({
        id: item.id,
        productName: item.productName,
        quantity: item.quantity,
        totalPriceCents: item.totalPriceCents,
        flavorVariant: item.flavorVariant,
        energyDrink: item.energyDrink,
        iceFlavor: item.iceFlavor,
        addonsJson: item.addonsJson,
        notes: item.notes,
      })),
    });
  } catch (err) {
    console.error("[GET /api/orders/track/[code]]", err);
    return NextResponse.json(
      { error: "Erro ao consultar o código de rastreio." },
      { status: 500 }
    );
  }
}
