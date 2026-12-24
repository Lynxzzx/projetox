"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bike,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  PackageCheck,
  PackageSearch,
  Sparkles,
  User,
} from "lucide-react";
import { formatBRL, formatSPDateTime } from "@/lib/format";

interface TrackedOrder {
  publicId: string;
  orderNumber: string;
  trackingCode: string;
  customerFirstName: string;
  neighborhood: string;
  city: string;
  state: string;
  totalCents: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  cardBrand?: string | null;
  cardLast4?: string | null;
  createdAt: string;
  paidAt?: string | null;
  items: {
    id: string;
    productName: string;
    quantity: number;
    totalPriceCents: number;
    flavorVariant?: string | null;
    energyDrink?: string | null;
    iceFlavor?: string | null;
    notes?: string | null;
  }[];
}

const STEPS = [
  { key: "PAID", label: "Confirmado", icon: CheckCircle2 },
  { key: "PREPARING", label: "Em preparo", icon: Sparkles },
  { key: "OUT_FOR_DELIVERY", label: "Em entrega", icon: Bike },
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

function RastrearContent() {
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get("codigo") || "").toUpperCase();

  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const searchOrder = useCallback(async (rawCode: string, silent = false) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as TrackedOrder & { error?: string };
      if (!res.ok) {
        if (!silent) {
          setOrder(null);
          setError(data.error || "Pedido não encontrado.");
        }
        return;
      }
      setOrder(data);
    } catch {
      if (!silent) setError("Erro de conexão ao buscar pedido.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) {
      void searchOrder(initialCode);
    }
  }, [initialCode, searchOrder]);

  // Live refresh every 5s while order is not finished
  useEffect(() => {
    if (!order || ["DELIVERED", "CANCELLED"].includes(order.orderStatus)) return;
    const interval = setInterval(() => {
      void searchOrder(order.trackingCode, true);
    }, 5000);
    return () => clearInterval(interval);
  }, [order, searchOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void searchOrder(codeInput);
  };

  const currentStep = order ? getStepIndex(order.orderStatus) : -1;

  return (
    <div className="min-h-screen bg-[#0B0B0E] pb-16">
      <header className="sticky top-0 z-30 border-b border-[#23232A] bg-[#0B0B0E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Cardápio
          </Link>

          <Link
            href="/conta"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#23232A] bg-[#141418] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#3A3A44] hover:text-white"
          >
            <User className="h-3.5 w-3.5 text-[#F5C518]" />
            Minha conta
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5C518]/15 text-[#F5C518]">
            <PackageSearch className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Rastrear pedido
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Digite o código de rastreio (ex: <span className="font-mono text-zinc-200">ADG-XXXX-XXXX</span>) para ver o status ao vivo.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2.5 rounded-2xl border border-[#23232A] bg-[#141418] p-4 sm:flex-row"
        >
          <input
            required
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="ADG-XXXX-XXXX"
            className="h-11 flex-1 rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-4 font-mono text-sm font-semibold tracking-wider text-white uppercase placeholder-zinc-500 outline-none focus:border-[#F5C518]"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-6 text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Buscar pedido"}
          </button>
        </form>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-sm text-red-200">
            <AlertCircle className="h-4.5 w-4.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {order && (
          <div className="mt-6 space-y-4">
            <section className="rounded-2xl border border-[#23232A] bg-[#141418] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#F5C518]">
                    {order.trackingCode}
                  </span>
                  <h2 className="font-display text-xl font-bold text-white">
                    Pedido {order.orderNumber} • {order.customerFirstName}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/15 px-3 py-1 text-xs font-semibold text-[#4ADE80]">
                  {order.paymentStatus === "PAID" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                  {order.orderStatus === "DELIVERED"
                    ? "Entregue"
                    : order.orderStatus === "OUT_FOR_DELIVERY"
                      ? "Saiu para entrega"
                      : order.orderStatus === "PREPARING"
                        ? "Em preparo"
                        : order.paymentStatus === "PAID"
                          ? "Pagamento confirmado"
                          : order.orderStatus === "CANCELLED"
                            ? "Cancelado"
                            : "Aguardando pagamento"}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-4 gap-2">
                {STEPS.map((st, idx) => {
                  const Icon = st.icon;
                  const done = currentStep >= idx;
                  const active = currentStep === idx;
                  return (
                    <div key={st.key} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                          done
                            ? "border-[#22C55E] bg-[#22C55E] text-[#0B0B0E]"
                            : "border-[#2A2A33] bg-[#0B0B0E] text-zinc-500"
                        } ${active ? "ring-4 ring-[#22C55E]/20" : ""}`}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <span
                        className={`text-center text-[11px] font-semibold ${
                          done ? "text-[#4ADE80]" : "text-zinc-500"
                        }`}
                      >
                        {st.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#23232A] pt-4 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#F5C518]" />
                  {order.neighborhood}, {order.city} - {order.state}
                </span>
                <span>{formatSPDateTime(order.createdAt)}</span>
              </div>
            </section>

            <section className="rounded-2xl border border-[#23232A] bg-[#141418] p-5">
              <h3 className="font-display text-sm font-bold text-white">Itens do pedido</h3>
              <div className="mt-3 space-y-2 text-sm">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-2 border-b border-[#23232A] pb-2 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {item.quantity}x {item.productName}
                        {item.flavorVariant ? ` (${item.flavorVariant})` : ""}
                      </p>
                      {(item.energyDrink || item.iceFlavor) && (
                        <p className="text-xs text-zinc-400">
                          {[item.energyDrink, item.iceFlavor].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>
                    <span className="price-num shrink-0 font-semibold text-zinc-200">
                      {formatBRL(item.totalPriceCents)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between border-t border-[#23232A] pt-3 text-base font-bold text-white">
                <span>Total (Frete Grátis)</span>
                <span className="price-num text-[#F5C518]">{formatBRL(order.totalCents)}</span>
              </div>
            </section>
          </div>
        )}

        <p className="mt-8 text-center text-xs text-zinc-500">
          Quer ver o histórico completo de todos os seus pedidos?{" "}
          <Link
            href="/conta"
            className="font-semibold text-zinc-300 underline underline-offset-4 hover:text-white"
          >
            Acesse sua conta
          </Link>
        </p>
      </main>
    </div>
  );
}

export default function RastrearPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
          <Loader2 className="h-7 w-7 animate-spin text-[#F5C518]" />
        </div>
      }
    >
      <RastrearContent />
    </Suspense>
  );
}
