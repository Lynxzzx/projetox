import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateValidatedItems,
  type IncomingCartItemPayload,
} from "@/data/catalog";
import {
  buildWebhookCallbackUrl,
  validateCheckoutAddress,
  type CheckoutAddressInput,
} from "@/lib/checkout-validation";
import { createPixCharge } from "@/lib/misticpay";
import {
  generatePublicId,
  generateTrackingCode,
  getAuthenticatedCustomer,
  getNextOrderSeq,
} from "@/lib/customer-auth";
import { formatOrderNumber, isValidCPF } from "@/lib/format";
import {
  extractCheckoutAttribution,
  type CheckoutAttributionInput,
} from "@/lib/meta-attribution-server";
import { buildPurchaseEventId } from "@/lib/meta-capi";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      address?: Partial<CheckoutAddressInput>;
      items?: IncomingCartItemPayload[];
      attribution?: Partial<CheckoutAttributionInput>;
    };

    const addrResult = validateCheckoutAddress(body.address ?? {});
    if (!addrResult.ok) {
      return NextResponse.json({ error: addrResult.error }, { status: 400 });
    }

    const cpf = addrResult.data.customerCpf || "";
    if (!isValidCPF(cpf)) {
      return NextResponse.json(
        { error: "Informe um CPF válido para gerar o Pix." },
        { status: 400 }
      );
    }

    const itemsResult = calculateValidatedItems(body.items ?? []);
    if (!itemsResult.ok) {
      return NextResponse.json({ error: itemsResult.error }, { status: 400 });
    }

    const { data: addr } = addrResult;
    const { data: priced } = itemsResult;
    const customer = await getAuthenticatedCustomer();
    const orderSeq = await getNextOrderSeq();
    const publicId = generatePublicId();
    const trackingCode = generateTrackingCode();
    const attribution = extractCheckoutAttribution(request, body.attribution);

    const order = await prisma.order.create({
      data: {
        orderSeq,
        publicId,
        trackingCode,
        ...(customer ? { userId: customer.id } : {}),
        customerName: addr.customerName,
        customerWhatsapp: addr.customerWhatsapp,
        customerCpf: cpf,
        cep: addr.cep,
        street: addr.street,
        number: addr.number,
        complement: addr.complement,
        neighborhood: addr.neighborhood,
        city: addr.city,
        state: addr.state,
        reference: addr.reference,
        subtotalCents: priced.subtotalCents,
        deliveryFeeCents: priced.deliveryFeeCents,
        totalCents: priced.totalCents,
        paymentMethod: "PIX",
        paymentStatus: "PENDING",
        orderStatus: "AWAITING_PAYMENT",
        marketingConsent: attribution.marketingConsent,
        metaFbp: attribution.metaFbp,
        metaFbc: attribution.metaFbc,
        metaFbclid: attribution.metaFbclid,
        utmSource: attribution.utmSource,
        utmMedium: attribution.utmMedium,
        utmCampaign: attribution.utmCampaign,
        utmContent: attribution.utmContent,
        utmTerm: attribution.utmTerm,
        metaEventSourceUrl: attribution.metaEventSourceUrl,
        metaClientIp: attribution.metaClientIp,
        metaClientUserAgent: attribution.metaClientUserAgent,
        metaPurchaseEventId: buildPurchaseEventId(publicId),
        items: {
          create: priced.items,
        },
      },
    });

    if (customer) {
      await prisma.user.update({
        where: { id: customer.id },
        data: {
          cpf,
          cep: addr.cep,
          street: addr.street,
          number: addr.number,
          complement: addr.complement ?? null,
          neighborhood: addr.neighborhood,
          city: addr.city,
          state: addr.state,
          reference: addr.reference ?? null,
        },
      });
    }

    const orderNumber = formatOrderNumber(order.orderSeq);
    const txId = `adega011_${order.publicId}`;

    let charge;
    try {
      charge = await createPixCharge({
        amountCents: order.totalCents,
        payerName: order.customerName,
        payerDocument: cpf,
        description: `Pedido ${orderNumber} — Veluxa Bebidas SP`,
        transactionId: txId,
        webhookUrl: buildWebhookCallbackUrl(),
      });
    } catch (err) {
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: "FAILED", orderStatus: "CANCELLED" },
      });
      const message =
        err instanceof Error ? err.message : "Erro ao gerar cobrança Pix na MisticPay.";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    await prisma.order.update({
      where: { id: order.id },
      data: {
        misticPayTxId: charge.transactionId,
        pixCopyPaste: charge.copyPaste,
        pixQrCodeBase64: charge.qrCodeBase64,
      },
    });

    return NextResponse.json({
      publicId: order.publicId,
      orderNumber,
      trackingCode: order.trackingCode,
      totalCents: order.totalCents,
      pixCopyPaste: charge.copyPaste,
      pixQrCodeBase64: charge.qrCodeBase64,
      demoMode: charge.demoMode,
    });
  } catch (err) {
    console.error("[POST /api/checkout/pix]", err);
    return NextResponse.json(
      { error: "Não foi possível criar o pedido Pix." },
      { status: 500 }
    );
  }
}
