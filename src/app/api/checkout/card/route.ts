import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateValidatedItems,
  type IncomingCartItemPayload,
} from "@/data/catalog";
import {
  validateCheckoutAddress,
  type CheckoutAddressInput,
} from "@/lib/checkout-validation";
import { createCardCharge } from "@/lib/misticpay";
import { markOrderPaidAndNotify } from "@/lib/order-lifecycle";
import {
  generatePublicId,
  generateTrackingCode,
  getAuthenticatedCustomer,
  getNextOrderSeq,
} from "@/lib/customer-auth";
import { digitsOnly, formatOrderNumber, isValidCPF } from "@/lib/format";
import {
  extractCheckoutAttribution,
  type CheckoutAttributionInput,
} from "@/lib/meta-attribution-server";
import { buildPurchaseEventId } from "@/lib/meta-capi";

interface CardPayload {
  number?: string;
  holderName?: string;
  expiry?: string;
  cvv?: string;
  cpf?: string;
  installments?: number;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      address?: Partial<CheckoutAddressInput>;
      items?: IncomingCartItemPayload[];
      card?: CardPayload;
      attribution?: Partial<CheckoutAttributionInput>;
    };

    const addrResult = validateCheckoutAddress(body.address ?? {});
    if (!addrResult.ok) {
      return NextResponse.json({ error: addrResult.error }, { status: 400 });
    }

    const card = body.card ?? {};
    const cardNumber = digitsOnly(card.number || "");
    const holderName = (card.holderName || "").trim();
    const expiry = (card.expiry || "").trim();
    const cvv = digitsOnly(card.cvv || "");
    const cpf = digitsOnly(card.cpf || addrResult.data.customerCpf || "");
    const installments = Math.min(3, Math.max(1, Math.floor(Number(card.installments || 1))));

    if (cardNumber.length < 13 || cardNumber.length > 16) {
      return NextResponse.json({ error: "Número do cartão inválido." }, { status: 400 });
    }
    if (holderName.length < 3) {
      return NextResponse.json({ error: "Informe o nome impresso no cartão." }, { status: 400 });
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      return NextResponse.json({ error: "Validade inválida (use MM/AA)." }, { status: 400 });
    }
    if (cvv.length < 3 || cvv.length > 4) {
      return NextResponse.json({ error: "CVV inválido." }, { status: 400 });
    }
    if (!isValidCPF(cpf)) {
      return NextResponse.json({ error: "Informe um CPF válido do titular." }, { status: 400 });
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
        paymentMethod: "CREDIT_CARD",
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
    const txId = `adega011_card_${order.publicId}`;

    // Never persist full card PAN or CVV in the database
    const charge = await createCardCharge({
      amountCents: order.totalCents,
      payerName: holderName,
      payerDocument: cpf,
      description: `Pedido ${orderNumber} — Veluxa Bebidas SP`,
      transactionId: txId,
      installments,
      card: {
        number: cardNumber,
        holderName,
        expiry,
        cvv,
      },
    });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        misticPayTxId: charge.transactionId,
        cardBrand: charge.cardBrand,
        cardLast4: charge.cardLast4,
      },
    });

    if (!charge.approved) {
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: "FAILED", orderStatus: "CANCELLED" },
      });
      return NextResponse.json(
        { error: charge.errorMessage || "Pagamento recusado." },
        { status: 402 }
      );
    }

    await markOrderPaidAndNotify(order.id, {
      cardBrand: charge.cardBrand,
      cardLast4: charge.cardLast4,
    });

    return NextResponse.json({
      publicId: order.publicId,
      orderNumber,
      trackingCode: order.trackingCode,
      totalCents: order.totalCents,
      paymentStatus: "PAID",
      cardBrand: charge.cardBrand,
      cardLast4: charge.cardLast4,
      demoMode: charge.demoMode,
    });
  } catch (err) {
    console.error("[POST /api/checkout/card]", err);
    return NextResponse.json(
      { error: "Não foi possível processar o pagamento no cartão." },
      { status: 500 }
    );
  }
}
