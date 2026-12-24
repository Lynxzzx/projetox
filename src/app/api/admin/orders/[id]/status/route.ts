import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { formatOrderNumber } from "@/lib/format";

const ALLOWED_STATUSES = new Set([
  "AWAITING_PAYMENT",
  "PAID",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const orderId = (id || "").trim();
    if (!/^[a-f\d]{24}$/i.test(orderId)) {
      return NextResponse.json({ error: "ID de pedido inválido." }, { status: 400 });
    }

    const body = (await request.json()) as { status?: string };
    const status = (body.status || "").toUpperCase().trim();

    if (!ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: "Status inválido." }, { status: 400 });
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        orderStatus: status,
        ...(status === "PAID" ? { paymentStatus: "PAID", paidAt: new Date() } : {}),
      },
      include: { items: true },
    });

    return NextResponse.json({
      order: {
        ...updated,
        orderNumber: formatOrderNumber(updated.orderSeq),
      },
    });
  } catch (err) {
    console.error("[PATCH /api/admin/orders/[id]/status]", err);
    return NextResponse.json({ error: "Erro ao atualizar status." }, { status: 500 });
  }
}
