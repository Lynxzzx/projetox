"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  buildFullAddressString,
  buildGoogleMapsLink,
  buildWazeLink,
  buildWhatsAppLink,
  formatBRL,
  formatElapsedTime,
  formatSPDateTime,
} from "@/lib/format";

interface AdminOrderItem {
  id: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  flavorVariant?: string | null;
  energyDrink?: string | null;
  iceFlavor?: string | null;
  addonsJson?: string | null;
  notes?: string | null;
}

interface AdminOrder {
  id: number;
  publicId: string;
  orderNumber: string;
  trackingCode?: string;
  customerName: string;
  customerWhatsapp: string;
  cep: string;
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
  paidAt?: string | null;
  notifiedAt?: string | null;
  notificationLog?: string | null;
  createdAt: string;
  items: AdminOrderItem[];
}

interface AdminSummary {
  paidToPrepare: number;
  preparing: number;
  outForDelivery: number;
  delivered: number;
  awaitingPayment: number;
  revenueTodayCents: number;
  ordersTodayCount: number;
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  AWAITING_PAYMENT: {
    label: "Aguardando Pix",
    className: "border-zinc-700 bg-zinc-800 text-zinc-300",
  },
  PAID: {
    label: "PAGO (Preparar)",
    className: "border-[#FACC15]/50 bg-[#FACC15]/20 text-[#FACC15]",
  },
  PREPARING: {
    label: "Em Preparo",
    className: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  },
  OUT_FOR_DELIVERY: {
    label: "Saiu para Entrega",
    className: "border-purple-500/40 bg-purple-500/15 text-purple-300",
  },
  DELIVERED: {
    label: "Entregue",
    className: "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#4ADE80]",
  },
  CANCELLED: {
    label: "Cancelado",
    className: "border-red-500/40 bg-red-500/15 text-red-300",
  },
};

const NEXT_STAGE_MAP: Record<string, { status: string; label: string; color: string }> = {
  PAID: {
    status: "PREPARING",
    label: "Iniciar Preparo",
    color: "bg-[#FACC15] text-[#0D0D0F]",
  },
  PREPARING: {
    status: "OUT_FOR_DELIVERY",
    label: "Despachar p/ Motoboy",
    color: "bg-sky-400 text-[#0D0D0F]",
  },
  OUT_FOR_DELIVERY: {
    status: "DELIVERED",
    label: "Marcar Entregue",
    color: "bg-[#22C55E] text-[#0D0D0F]",
  },
};

export default function AdminPedidosPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [filter, setFilter] = useState<string>("ACTIVE");
  const [refreshing, setRefreshing] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [copiedTrackId, setCopiedTrackId] = useState<number | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);

  const fetchOrders = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/orders");
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        orders: AdminOrder[];
        summary: AdminSummary;
      };
      setOrders(data.orders);
      setSummary(data.summary);
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("/api/admin/auth");
        const data = (await res.json()) as { authenticated?: boolean };
        setAuthenticated(Boolean(data.authenticated));
      } finally {
        setAuthChecked(true);
      }
    };
    void check();
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    void fetchOrders();
    const interval = setInterval(() => {
      void fetchOrders();
    }, 5000);
    return () => clearInterval(interval);
  }, [authenticated, fetchOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setLoginError(data.error || "Senha incorreta.");
        return;
      }
      setAuthenticated(true);
      setPassword("");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setOrders([]);
  };

  const handleUpdateStatus = async (orderId: number, status: string) => {
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        await fetchOrders();
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleResendAlert = async (orderId: number) => {
    setBusyOrderId(orderId);
    try {
      await fetch(`/api/admin/orders/${orderId}/notify`, { method: "POST" });
      await fetchOrders();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCopyAddress = async (order: AdminOrder) => {
    const full = `${buildFullAddressString(order)}${order.reference ? ` (Ref: ${order.reference})` : ""}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedId(order.id);
      setTimeout(() => setCopiedId((curr) => (curr === order.id ? null : curr)), 2000);
    } catch {
      // ignore
    }
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
        <Loader2 className="h-8 w-8 animate-spin text-[#FACC15]" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E] p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-3xl border border-[#23232A] bg-[#141418] p-6 shadow-2xl"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FACC15]/15 text-[#FACC15]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-center text-xl font-extrabold text-white">
            Painel da Veluxa Bebidas
          </h1>
          <p className="mt-1 text-center text-xs text-zinc-400">
            Digite a senha do administrador (`ADMIN_PASSWORD`) para acessar a fila de pedidos.
          </p>

          {loginError && (
            <p className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-center text-xs font-semibold text-red-300">
              {loginError}
            </p>
          )}

          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Senha do painel"
            className="mt-5 h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
          />

          <button
            type="submit"
            disabled={loggingIn}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] text-sm font-extrabold text-[#0D0D0F] transition hover:brightness-105 disabled:opacity-60"
          >
            {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar no Painel"}
          </button>

          <Link
            href="/"
            className="mt-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para a loja
          </Link>
        </form>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (filter === "ALL") return true;
    if (filter === "ACTIVE") {
      return ["PAID", "PREPARING", "OUT_FOR_DELIVERY"].includes(o.orderStatus);
    }
    return o.orderStatus === filter;
  });

  return (
    <div className="min-h-screen bg-[#0B0B0E] pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#23232A] bg-[#0B0B0E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#23232A] bg-[#141418] text-zinc-300 hover:text-white"
              title="Ver loja"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
                Painel de Pedidos
                <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#22C55E]" />
                  Ao vivo
                </span>
              </h1>
              <p className="text-[11px] text-zinc-400">Veluxa Bebidas — Fila Bar & Motoboy SP</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchOrders(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#23232A] bg-[#141418] px-3 py-2 text-xs font-bold text-zinc-200 hover:border-zinc-600"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#23232A] bg-[#141418] px-3 py-2 text-xs font-bold text-zinc-400 hover:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5">
        {/* KPIs */}
        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#FACC15]/35 bg-[#141418] p-4">
              <p className="text-[11px] font-bold uppercase text-zinc-400">PAGO (Preparar)</p>
              <p className="mt-1 text-2xl font-black text-[#FACC15]">
                {summary.paidToPrepare}
              </p>
            </div>
            <div className="rounded-2xl border border-sky-500/30 bg-[#141418] p-4">
              <p className="text-[11px] font-bold uppercase text-zinc-400">Em Preparo</p>
              <p className="mt-1 text-2xl font-black text-sky-300">{summary.preparing}</p>
            </div>
            <div className="rounded-2xl border border-purple-500/30 bg-[#141418] p-4">
              <p className="text-[11px] font-bold uppercase text-zinc-400">Em Entrega</p>
              <p className="mt-1 text-2xl font-black text-purple-300">
                {summary.outForDelivery}
              </p>
            </div>
            <div className="rounded-2xl border border-[#22C55E]/35 bg-[#141418] p-4">
              <p className="text-[11px] font-bold uppercase text-zinc-400">Vendas Hoje</p>
              <p className="mt-1 text-xl font-black text-[#4ADE80]">
                {formatBRL(summary.revenueTodayCents)}
              </p>
              <p className="text-[10px] text-zinc-500">
                {summary.ordersTodayCount} pedidos pagos
              </p>
            </div>
          </div>
        )}

        {/* Filter Pills */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {[
            { id: "ACTIVE", label: "Fila Ativa" },
            { id: "PAID", label: "PAGO (Preparar)" },
            { id: "PREPARING", label: "Em Preparo" },
            { id: "OUT_FOR_DELIVERY", label: "Saiu para Entrega" },
            { id: "DELIVERED", label: "Entregues" },
            { id: "AWAITING_PAYMENT", label: "Aguardando Pix" },
            { id: "ALL", label: "Todos" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                filter === tab.id
                  ? "border-[#FACC15] bg-[#FACC15] text-[#0D0D0F]"
                  : "border-[#23232A] bg-[#141418] text-zinc-300 hover:border-zinc-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Orders Grid */}
        {filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-[#23232A] bg-[#141418] p-10 text-center">
            <p className="text-base font-bold text-white">Nenhum pedido neste filtro</p>
            <p className="mt-1 text-xs text-zinc-400">
              Novos pedidos pagos aparecem automaticamente aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredOrders.map((order) => {
              const badge = STATUS_BADGES[order.orderStatus] ?? STATUS_BADGES.AWAITING_PAYMENT;
              const nextStage = NEXT_STAGE_MAP[order.orderStatus];
              const fullAddress = buildFullAddressString(order);
              const mapsLink = buildGoogleMapsLink(fullAddress);
              const wazeLink = buildWazeLink(fullAddress);
              const waLink = buildWhatsAppLink(
                order.customerWhatsapp,
                `Olá ${order.customerName}! Sobre seu pedido ${order.orderNumber} na Veluxa Bebidas:`
              );
              const isBusy = busyOrderId === order.id;

              return (
                <article
                  key={order.id}
                  className="flex flex-col justify-between rounded-3xl border border-[#23232A] bg-[#141418] p-4 sm:p-5"
                >
                  <div>
                    {/* Order Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#23232A] pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-lg font-black text-white">
                            {order.orderNumber}
                          </span>
                          {order.trackingCode && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!order.trackingCode) return;
                                void navigator.clipboard.writeText(order.trackingCode);
                                setCopiedTrackId(order.id);
                                setTimeout(
                                  () => setCopiedTrackId((c) => (c === order.id ? null : c)),
                                  1800
                                );
                              }}
                              title="Copiar código de rastreio"
                              className="inline-flex items-center gap-1 rounded-md border border-[#2A2A33] bg-[#0B0B0E] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F5C518] transition hover:border-[#F5C518]"
                            >
                              {copiedTrackId === order.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[#4ADE80]" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  {order.trackingCode}
                                </>
                              )}
                            </button>
                          )}
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                          <Clock className="h-3 w-3" />
                          {formatSPDateTime(order.createdAt)} • {formatElapsedTime(order.createdAt)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-black text-[#FACC15]">
                          {formatBRL(order.totalCents)}
                        </p>
                        <p className="text-[11px] font-semibold text-zinc-400">
                          {order.paymentMethod === "PIX"
                            ? "Pix"
                            : `Cartão ${order.cardBrand || ""} ${order.cardLast4 ? `••${order.cardLast4}` : ""}`}
                        </p>
                      </div>
                    </div>

                    {/* Items */}
                    <div className="mt-3 space-y-2">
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
                            className="rounded-2xl border border-[#23232A] bg-[#0B0B0E]/70 p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-extrabold text-white">
                                {item.quantity}x {item.productName}
                                {item.flavorVariant ? (
                                  <span className="text-[#FACC15]"> ({item.flavorVariant})</span>
                                ) : null}
                              </p>
                              <span className="shrink-0 text-xs font-bold text-zinc-300">
                                {formatBRL(item.totalPriceCents)}
                              </span>
                            </div>

                            {(item.energyDrink || item.iceFlavor || addons.length > 0) && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {item.energyDrink && (
                                  <span className="rounded-md bg-[#22C55E]/15 px-2 py-0.5 text-[11px] font-bold text-[#4ADE80]">
                                    {item.energyDrink}
                                  </span>
                                )}
                                {item.iceFlavor && (
                                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                                    {item.iceFlavor}
                                  </span>
                                )}
                                {addons.map((a, idx) => (
                                  <span
                                    key={idx}
                                    className="rounded-md bg-[#FACC15]/15 px-2 py-0.5 text-[11px] font-bold text-[#FACC15]"
                                  >
                                    +{a.label}
                                  </span>
                                ))}
                              </div>
                            )}

                            {item.notes && (
                              <p className="mt-2 rounded-lg border border-[#FACC15]/40 bg-[#FACC15]/15 px-2.5 py-1.5 text-xs font-bold text-[#FACC15]">
                                Obs: {item.notes}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Customer & Address */}
                    <div className="mt-3 rounded-2xl border border-[#23232A] bg-[#0B0B0E]/50 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-extrabold text-white">{order.customerName}</p>
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E]/15 px-2.5 py-1 font-bold text-[#4ADE80] hover:bg-[#22C55E] hover:text-[#0D0D0F]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {order.customerWhatsapp}
                        </a>
                      </div>

                      <div className="mt-2 flex items-start gap-2 text-zinc-300">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                        <div>
                          <p>{fullAddress}</p>
                          {order.reference && (
                            <p className="mt-0.5 text-zinc-400">
                              <strong className="text-zinc-300">Ref:</strong> {order.reference}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Motoboy Quick Actions */}
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyAddress(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#23232A] bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 hover:border-zinc-500"
                        >
                          {copiedId === order.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#4ADE80]" />
                              Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copiar Endereço
                            </>
                          )}
                        </button>
                        <a
                          href={mapsLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#23232A] bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 hover:border-[#FACC15]/60 hover:text-[#FACC15]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Google Maps
                        </a>
                        <a
                          href={wazeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#23232A] bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 hover:border-sky-400/60 hover:text-sky-300"
                        >
                          <Navigation className="h-3 w-3" />
                          Waze
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Stage Controls */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#23232A] pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResendAlert(order.id)}
                        title={order.notificationLog || "Reenviar alerta pós-venda"}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#23232A] bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-300 hover:border-[#FACC15]/60 hover:text-[#FACC15] disabled:opacity-50"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        Alertar
                      </button>

                      {order.orderStatus === "AWAITING_PAYMENT" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUpdateStatus(order.id, "PAID")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15]/20 px-3 py-2 text-xs font-bold text-[#FACC15] hover:bg-[#FACC15] hover:text-[#0D0D0F] disabled:opacity-50"
                        >
                          Confirmar Pago
                        </button>
                      )}
                    </div>

                    {nextStage && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateStatus(order.id, nextStage.status)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold shadow-md transition hover:brightness-110 disabled:opacity-50 ${nextStage.color}`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : nextStage.status === "PREPARING" ? (
                          <Sparkles className="h-3.5 w-3.5" />
                        ) : nextStage.status === "OUT_FOR_DELIVERY" ? (
                          <Bike className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {nextStage.label}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
