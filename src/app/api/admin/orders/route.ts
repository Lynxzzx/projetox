import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { resolveTrackingCode } from "@/lib/customer-auth";
import { formatOrderNumber } from "@/lib/format";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const paidOrdersToday = orders.filter(
      (o) => o.paymentStatus === "PAID" && o.createdAt >= startOfDay
    );

    const summary = {
      paidToPrepare: orders.filter((o) => o.orderStatus === "PAID").length,
      preparing: orders.filter((o) => o.orderStatus === "PREPARING").length,
      outForDelivery: orders.filter((o) => o.orderStatus === "OUT_FOR_DELIVERY").length,
      delivered: orders.filter((o) => o.orderStatus === "DELIVERED").length,
      awaitingPayment: orders.filter((o) => o.orderStatus === "AWAITING_PAYMENT").length,
      revenueTodayCents: paidOrdersToday.reduce((sum, o) => sum + o.totalCents, 0),
      ordersTodayCount: paidOrdersToday.length,
    };

    return NextResponse.json({
      orders: orders.map((order) => ({
        ...order,
        orderNumber: formatOrderNumber(order.orderSeq),
        trackingCode: resolveTrackingCode(order),
      })),
      summary,
    });
  } catch (err) {
    console.error("[GET /api/admin/orders]", err);
    return NextResponse.json({ error: "Erro ao listar pedidos." }, { status: 500 });
  }
}
