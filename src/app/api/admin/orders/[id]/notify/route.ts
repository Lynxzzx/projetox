import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { markOrderPaidAndNotify } from "@/lib/order-lifecycle";
import { prisma } from "@/lib/prisma";
import { notifyNewPaidOrder } from "@/lib/notifications";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "ID de pedido inválido." }, { status: 400 });
    }

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }

    if (existing.paymentStatus === "PAID") {
      const updated = await markOrderPaidAndNotify(orderId, { forceNotify: true });
      return NextResponse.json({ ok: true, notificationLog: updated?.notificationLog });
    }

    const { summary } = await notifyNewPaidOrder(existing);
    await prisma.order.update({
      where: { id: orderId },
      data: { notifiedAt: new Date(), notificationLog: summary },
    });

    return NextResponse.json({ ok: true, notificationLog: summary });
  } catch (err) {
    console.error("[POST /api/admin/orders/[id]/notify]", err);
    return NextResponse.json({ error: "Falha ao reenviar notificação." }, { status: 500 });
  }
}
