import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedCustomer,
  resolveTrackingCode,
} from "@/lib/customer-auth";
import { formatOrderNumber } from "@/lib/format";

export async function GET() {
  try {
    const user = await getAuthenticatedCustomer();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const orders = await prisma.order.findMany({
      where: { userId: user.id },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      orders: orders.map((order) => ({
        id: order.id,
        publicId: order.publicId,
        orderNumber: formatOrderNumber(order.orderSeq),
        trackingCode: resolveTrackingCode(order),
        street: order.street,
        number: order.number,
        complement: order.complement,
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
      })),
    });
  } catch (err) {
    console.error("[GET /api/account/orders]", err);
    return NextResponse.json(
      { error: "Não foi possível carregar seus pedidos." },
      { status: 500 }
    );
  }
}
