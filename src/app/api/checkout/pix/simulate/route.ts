import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isDemoMode } from "@/lib/misticpay";
import { markOrderPaidAndNotify } from "@/lib/order-lifecycle";
import { formatOrderNumber } from "@/lib/format";

export async function POST(request: Request) {
  if (
    process.env.VERCEL_ENV === "production" ||
    process.env.NODE_ENV === "production" ||
    !isDemoMode()
  ) {
    return NextResponse.json(
      { error: "Simulação desativada em produção." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { publicId?: string };
    if (!body.publicId) {
      return NextResponse.json({ error: "publicId é obrigatório." }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { publicId: body.publicId },
    });

    if (!order) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }

    const updated = await markOrderPaidAndNotify(order.id);

    return NextResponse.json({
      ok: true,
      publicId: updated?.publicId,
      orderNumber: updated ? formatOrderNumber(updated.orderSeq) : undefined,
      paymentStatus: updated?.paymentStatus,
      orderStatus: updated?.orderStatus,
    });
  } catch (err) {
    console.error("[POST /api/checkout/pix/simulate]", err);
    return NextResponse.json({ error: "Falha ao simular confirmação." }, { status: 500 });
  }
}
