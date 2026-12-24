import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPaidStatusString, verifyWebhookRequest } from "@/lib/misticpay";
import { markOrderPaidAndNotify } from "@/lib/order-lifecycle";
import { formatOrderNumber } from "@/lib/format";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();

    if (!verifyWebhookRequest(rawBody, request)) {
      return NextResponse.json({ error: "Assinatura ou segredo inválido." }, { status: 401 });
    }

    const payload = (rawBody ? JSON.parse(rawBody) : {}) as Record<string, unknown>;
    const nested =
      payload.data && typeof payload.data === "object"
        ? (payload.data as Record<string, unknown>)
        : payload;

    const txId = String(
      nested.transactionId || payload.transactionId || nested.id || payload.id || ""
    ).trim();
    const publicIdFromTx = txId
      .replace(/^adega011_card_/, "")
      .replace(/^adega011_/, "");
    const status = String(
      nested.transactionState ||
        payload.transactionState ||
        nested.status ||
        payload.status ||
        payload.event ||
        ""
    ).toUpperCase();

    if (!txId && !publicIdFromTx) {
      return NextResponse.json(
        { error: "transactionId não informado no payload." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(txId ? [{ misticPayTxId: txId }] : []),
          ...(publicIdFromTx ? [{ publicId: publicIdFromTx }] : []),
        ],
      },
    });

    if (!order) {
      return NextResponse.json({ received: true, matched: false }, { status: 200 });
    }

    if (isPaidStatusString(status)) {
      const updated = await markOrderPaidAndNotify(order.id);
      return NextResponse.json({
        received: true,
        matched: true,
        orderNumber: updated ? formatOrderNumber(updated.orderSeq) : undefined,
        paymentStatus: updated?.paymentStatus,
        notifiedAt: updated?.notifiedAt,
      });
    }

    if (["FAILED", "CANCELLED", "CANCELED", "REFUNDED", "EXPIRED"].includes(status)) {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: status === "REFUNDED" ? "REFUNDED" : "FAILED",
          ...(order.orderStatus === "AWAITING_PAYMENT" ? { orderStatus: "CANCELLED" } : {}),
        },
      });
    }

    return NextResponse.json({ received: true, matched: true, status });
  } catch (err) {
    console.error("[POST /api/webhooks/misticpay]", err);
    return NextResponse.json({ error: "Erro ao processar webhook." }, { status: 500 });
  }
}
