"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  MapPin,
  MessageCircle,
  PackageCheck,
  Sparkles,
  User,
} from "lucide-react";
import { STORE_INFO } from "@/data/catalog";
import { buildWhatsAppLink, formatBRL, formatSPDateTime } from "@/lib/format";
import { isMarketingConsentGranted } from "@/lib/consent";
import { buildPurchaseEventId, trackMetaEvent } from "@/lib/meta-pixel";

interface OrderStatusData {
  publicId: string;
  orderNumber: string;
  trackingCode?: string;
  customerName: string;
  street: string;
  number: string;
  complement?: string | null;
  neighborhood: string;
  city: string;
  state: string;
  reference?: string | null;
  totalCents: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  cardBrand?: string | null;
  cardLast4?: string | null;
  createdAt: string;
  paidAt?: string | null;
  marketingConsent?: boolean;
  metaPurchaseEventId?: string;
  canTrackBrowserPurchase?: boolean;
  items: {
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    totalPriceCents: number;
    flavorVariant?: string | null;
    energyDrink?: string | null;
    iceFlavor?: string | null;
    addonsJson?: string | null;
    notes?: string | null;
  }[];
}

const STEPS = [
  { key: "PAID", label: "Pagamento Confirmado", icon: CheckCircle2 },
  { key: "PREPARING", label: "Em Preparo", icon: Sparkles },
  { key: "OUT_FOR_DELIVERY", label: "Saiu para Entrega", icon: Bike },
  { key: "DELIVERED", label: "Entregue", icon: PackageCheck },
];

function getStepIndex(orderStatus: string): number {
  switch (orderStatus) {
    case "PAID":
      return 0;
    case "PREPARING":
      return 1;
    case "OUT_FOR_DELIVERY":
      return 2;
    case "DELIVERED":
      return 3;
    default:
      return -1;
  }
}

function OrderTrackingContent() {
  const params = useParams<{ publicId: string }>();
  const publicId = params?.publicId;

  const [order, setOrder] = useState<OrderStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const hasTrackedPurchaseRef = useRef(false);

  const handleCopyCode = async () => {
    if (!order?.trackingCode) return;
    try {
      await navigator.clipboard.writeText(order.trackingCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!publicId) return;
    let active = true;

    const load = async () => {
      try {
        const res = await fetch(`/api/orders/${publicId}/status`);
        if (res.status === 404) {
          if (active) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as OrderStatusData;
        if (active) {
          setOrder(data);
          setLoading(false);
        }
      } catch {
        // retry on next interval
      }
    };

    void load();
    const interval = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [publicId]);

  useEffect(() => {
    if (
      !order ||
      order.paymentStatus !== "PAID" ||
      !order.canTrackBrowserPurchase ||
      !isMarketingConsentGranted() ||
      hasTrackedPurchaseRef.current
    ) {
      return;
    }

    const storageKey = "veluxa_meta_purchase_" + order.publicId;
    try {
      if (window.localStorage.getItem(storageKey)) {
        hasTrackedPurchaseRef.current = true;
        return;
      }
    } catch {
      // rely on server-side atomic claim
    }

    hasTrackedPurchaseRef.current = true;
    let cancelled = false;

    const claimAndTrack = async () => {
      try {
        const res = await fetch(`/api/orders/${order.publicId}/meta-tracked`, {
          method: "POST",
        });
        if (!res.ok) {
          hasTrackedPurchaseRef.current = false;
          return;
        }
        const claim = (await res.json()) as {
          shouldTrack?: boolean;
          eventId?: string;
        };
        if (cancelled || !claim.shouldTrack) {
          return;
        }

        const eventId =
          claim.eventId ||
          order.metaPurchaseEventId ||
          buildPurchaseEventId(order.publicId);

        const contentIds = order.items.map((i) => i.productId);
        const contents = order.items.map((i) => ({
          id: i.productId,
          quantity: i.quantity,
          item_price: Number((i.unitPriceCents / 100).toFixed(2)),
        }));

        trackMetaEvent(
          "Purchase",
          {
            value: Number((order.totalCents / 100).toFixed(2)),
            currency: "BRL",
            content_ids: contentIds,
            contents,
            content_type: "product",
            num_items: order.items.reduce((sum, i) => sum + i.quantity, 0),
            order_id: order.publicId,
          },
          { eventID: eventId }
        );

        try {
          window.localStorage.setItem(storageKey, "1");
        } catch {
          // ignore storage errors
        }
      } catch {
        hasTrackedPurchaseRef.current = false;
      }
    };

    void claimAndTrack();
    return () => {
      cancelled = true;
    };
  }, [order]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
        <Loader2 className="h-8 w-8 animate-spin text-[#FACC15]" />
      </div>
    );
  }

  if (notFound || !order) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0E] p-6 text-center">
        <div className="max-w-sm rounded-3xl border border-[#23232A] bg-[#141418] p-8">
          <h1 className="text-xl font-extrabold text-white">Pedido não encontrado</h1>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#FACC15] px-5 py-3 text-sm font-extrabold text-[#0D0D0F]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao cardápio
          </Link>
        </div>
      </div>
    );
  }

  const currentStep = getStepIndex(order.orderStatus);
  const supportLink = buildWhatsAppLink(
    STORE_INFO.whatsappSupport,
    `Olá! Gostaria de falar sobre meu pedido ${order.orderNumber} na Veluxa Bebidas.`
  );

  return (
    <div className="min-h-screen bg-[#0B0B0E] px-4 py-8">
      <div className="mx-auto max-w-xl space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao cardápio
        </Link>

        {/* Status Hero Card */}
        <section className="rounded-3xl border border-[#22C55E]/35 bg-[#141418] p-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#22C55E]/15 text-[#22C55E]">
            {order.paymentStatus === "PAID" ? (
              <CheckCircle2 className="h-8 w-8" />
            ) : (
              <Clock className="h-8 w-8 animate-pulse text-[#FACC15]" />
            )}
          </div>

          <span className="rounded-full bg-[#FACC15] px-3 py-1 text-xs font-black text-[#0D0D0F]">
            Pedido {order.orderNumber}
          </span>

          {order.trackingCode && (
            <div className="mt-3 flex flex-col items-center gap-1.5">
              <span className="text-[11px] font-medium text-zinc-400">
                Código de rastreio do seu pedido
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-4 py-2 font-mono text-sm font-bold tracking-wider text-white transition hover:border-[#F5C518]"
              >
                <span>{order.trackingCode}</span>
                {copiedCode ? (
                  <Check className="h-4 w-4 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-4 w-4 text-[#F5C518]" />
                )}
              </button>
            </div>
          )}

          <h1 className="mt-3 text-2xl font-black text-white">
            {order.orderStatus === "DELIVERED"
              ? "Pedido entregue! Bom rolê!"
              : order.orderStatus === "OUT_FOR_DELIVERY"
                ? "Motoboy a caminho!"
                : order.orderStatus === "PREPARING"
                  ? "Preparando seu copão..."
                  : order.paymentStatus === "PAID"
                    ? "Pagamento confirmado!"
                    : "Aguardando confirmação do pagamento"}
          </h1>

          <p className="mt-1.5 text-sm text-zinc-400">
            {order.orderStatus === "DELIVERED"
              ? `Entregue em ${order.neighborhood}, São Paulo.`
              : "Previsão de entrega: 20 a 40 min • Frete Grátis SP"}
          </p>

          {/* Progress Steps */}
          <div className="mt-6 grid grid-cols-4 gap-2">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              const done = currentStep >= idx;
              const active = currentStep === idx;
              return (
                <div key={step.key} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition ${
                      done
                        ? "border-[#22C55E] bg-[#22C55E] text-[#0D0D0F]"
                        : "border-[#23232A] bg-[#0B0B0E] text-zinc-500"
                    } ${active ? "ring-4 ring-[#22C55E]/25" : ""}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`text-[10px] font-bold leading-tight ${
                      done ? "text-[#4ADE80]" : "text-zinc-500"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Address & Payment */}
        <section className="space-y-3 rounded-3xl border border-[#23232A] bg-[#141418] p-5">
          <div className="flex items-start gap-2.5 text-sm">
            <MapPin className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#FACC15]" />
            <div>
              <p className="font-bold text-white">
                {order.street}, {order.number}
                {order.complement ? ` — ${order.complement}` : ""}
              </p>
              <p className="text-xs text-zinc-400">
                {order.neighborhood}, {order.city} - {order.state}
              </p>
              {order.reference && (
                <p className="mt-0.5 text-xs text-zinc-500">Ref: {order.reference}</p>
              )}
            </div>
          </div>

          <div className="border-t border-[#23232A] pt-3 text-xs text-zinc-400">
            <div className="flex justify-between">
              <span>Forma de pagamento</span>
              <span className="font-bold text-zinc-200">
                {order.paymentMethod === "PIX"
                  ? "Pix (MisticPay)"
                  : `Cartão ${order.cardBrand || ""} ${order.cardLast4 ? `•••• ${order.cardLast4}` : ""}`}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span>Data</span>
              <span>{formatSPDateTime(order.createdAt)}</span>
            </div>
          </div>
        </section>

        {/* Items */}
        <section className="rounded-3xl border border-[#23232A] bg-[#141418] p-5">
          <h2 className="text-sm font-extrabold text-white">Itens do Pedido</h2>
          <div className="mt-3 space-y-2.5">
            {order.items.map((item) => {
              let addons: { label: string }[] = [];
              if (item.addonsJson) {
                try {
                  addons = JSON.parse(item.addonsJson);
                } catch {
                  addons = [];
                }
              }
              return (
                <div
                  key={item.id}
                  className="flex justify-between gap-2 border-b border-[#23232A]/70 pb-2.5 last:border-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-bold text-white">
                      {item.quantity}x {item.productName}
                      {item.flavorVariant ? ` (${item.flavorVariant})` : ""}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {[
                        item.energyDrink,
                        item.iceFlavor,
                        ...addons.map((a) => `+${a.label}`),
                      ]
                        .filter(Boolean)
                        .join(" | ")}
                    </p>
                    {item.notes && (
                      <p className="mt-0.5 text-[11px] font-medium text-[#FACC15]">
                        Obs: {item.notes}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-sm font-bold text-zinc-200">
                    {formatBRL(item.totalPriceCents)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex justify-between border-t border-[#23232A] pt-3 text-base font-black text-white">
            <span>Total (Frete Grátis)</span>
            <span className="text-[#FACC15]">{formatBRL(order.totalCents)}</span>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Link
            href="/conta"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#2A2A33] bg-[#141418] py-3.5 text-sm font-bold text-zinc-200 transition hover:border-[#F5C518] hover:text-white"
          >
            <User className="h-4.5 w-4.5 text-[#F5C518]" />
            Ver em Meus Pedidos
          </Link>

          <a
            href={supportLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#22C55E]/40 bg-[#22C55E]/15 py-3.5 text-sm font-extrabold text-[#4ADE80] transition hover:bg-[#22C55E] hover:text-[#0D0D0F]"
          >
            <MessageCircle className="h-4.5 w-4.5" />
            WhatsApp da Adega
          </a>
        </div>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
          <Loader2 className="h-8 w-8 animate-spin text-[#FACC15]" />
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}
