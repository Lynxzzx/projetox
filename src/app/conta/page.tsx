"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  LogOut,
  MapPin,
  Package,
  PackageCheck,
  PackageSearch,
  RefreshCw,
  Save,
  Sparkles,
  User,
} from "lucide-react";
import { useAuth, type CustomerProfile } from "@/context/AuthContext";
import {
  digitsOnly,
  formatBRL,
  formatSPDateTime,
  maskCEP,
  maskCPF,
  maskWhatsApp,
} from "@/lib/format";

interface AccountOrderItem {
  id: string;
  productName: string;
  quantity: number;
  totalPriceCents: number;
  flavorVariant?: string | null;
  energyDrink?: string | null;
  iceFlavor?: string | null;
  addonsJson?: string | null;
  notes?: string | null;
}

interface AccountOrder {
  id: number;
  publicId: string;
  orderNumber: string;
  trackingCode: string;
  street: string;
  number: string;
  complement?: string | null;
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
  items: AccountOrderItem[];
}

const ORDER_STATUS_META: Record<string, { label: string; badge: string; step: number }> = {
  AWAITING_PAYMENT: {
    label: "Aguardando pagamento",
    badge: "border-[#F5C518]/35 bg-[#F5C518]/10 text-[#F5C518]",
    step: -1,
  },
  PAID: {
    label: "Pago • Em fila",
    badge: "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#4ADE80]",
    step: 0,
  },
  PREPARING: {
    label: "Em preparo",
    badge: "border-sky-500/35 bg-sky-500/10 text-sky-300",
    step: 1,
  },
  OUT_FOR_DELIVERY: {
    label: "Saiu para entrega",
    badge: "border-amber-500/35 bg-amber-500/10 text-amber-300",
    step: 2,
  },
  DELIVERED: {
    label: "Entregue",
    badge: "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#4ADE80]",
    step: 3,
  },
  CANCELLED: {
    label: "Cancelado",
    badge: "border-red-500/35 bg-red-500/10 text-red-300",
    step: -1,
  },
};

const MINI_STEPS = [
  { label: "Pago", icon: CheckCircle2 },
  { label: "Preparo", icon: Sparkles },
  { label: "Entrega", icon: Bike },
  { label: "Entregue", icon: PackageCheck },
];

function ContaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const initialMode = searchParams.get("modo") === "registro" ? "register" : "login";
  const initialTab = searchParams.get("aba") === "dados" ? "profile" : "orders";

  const { user, loading, setUser, logout } = useAuth();

  // Auth form state
  const [authMode, setAuthMode] = useState<"login" | "register">(initialMode);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regWhatsapp, setRegWhatsapp] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // Dashboard state
  const [activeTab, setActiveTab] = useState<"orders" | "profile">(initialTab);
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: "",
    whatsapp: "",
    cpf: "",
    cep: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "São Paulo",
    state: "SP",
    reference: "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [loadingCep, setLoadingCep] = useState(false);

  useEffect(() => {
    setAuthMode(searchParams.get("modo") === "registro" ? "register" : "login");
  }, [searchParams]);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      name: user.name || "",
      whatsapp: user.whatsapp || "",
      cpf: user.cpf ? maskCPF(user.cpf) : "",
      cep: user.cep ? maskCEP(user.cep) : "",
      street: user.street || "",
      number: user.number || "",
      complement: user.complement || "",
      neighborhood: user.neighborhood || "",
      city: user.city || "São Paulo",
      state: user.state || "SP",
      reference: user.reference || "",
    });
  }, [user]);

  const loadOrders = useCallback(async (showSpinner = false) => {
    if (showSpinner) setOrdersLoading(true);
    try {
      const res = await fetch("/api/account/orders", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: AccountOrder[] };
      setOrders(data.orders ?? []);
    } finally {
      if (showSpinner) setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void loadOrders(true);
    const interval = setInterval(() => {
      void loadOrders(false);
    }, 10000);
    return () => clearInterval(interval);
  }, [user, loadOrders]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        user?: CustomerProfile;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setAuthError(data.error || "Não foi possível entrar.");
        return;
      }
      setUser(data.user);
      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
      }
    } catch {
      setAuthError("Erro de conexão ao entrar.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          whatsapp: regWhatsapp,
          password: regPassword,
        }),
      });
      const data = (await res.json()) as {
        user?: CustomerProfile;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setAuthError(data.error || "Não foi possível criar a conta.");
        return;
      }
      setUser(data.user);
      if (nextPath && nextPath.startsWith("/")) {
        router.push(nextPath);
      }
    } catch {
      setAuthError("Erro de conexão ao cadastrar.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCepLookup = async (rawCep: string) => {
    const masked = maskCEP(rawCep);
    setProfileForm((p) => ({ ...p, cep: masked }));
    const digits = digitsOnly(masked);
    if (digits.length !== 8) return;

    setLoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = (await res.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (!data.erro) {
        setProfileForm((p) => ({
          ...p,
          street: data.logradouro || p.street,
          neighborhood: data.bairro || p.neighborhood,
          city: data.localidade || p.city,
          state: data.uf || p.state,
        }));
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingCep(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileFeedback(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm),
      });
      const data = (await res.json()) as {
        user?: CustomerProfile;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setProfileFeedback({
          type: "error",
          text: data.error || "Erro ao salvar dados.",
        });
        return;
      }
      setUser(data.user);
      setProfileFeedback({
        type: "ok",
        text: "Seus dados e endereço padrão foram atualizados.",
      });
    } catch {
      setProfileFeedback({
        type: "error",
        text: "Falha de conexão ao salvar.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
        <Loader2 className="h-7 w-7 animate-spin text-[#F5C518]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0E] pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#23232A] bg-[#0B0B0E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao cardápio
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/rastrear"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#23232A] bg-[#141418] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#3A3A44] hover:text-white"
            >
              <PackageSearch className="h-3.5 w-3.5 text-[#F5C518]" />
              Rastrear pedido
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-8">
        {!user ? (
          /* LOGGED OUT: LOGIN / REGISTER */
          <div className="mx-auto max-w-md">
            <div className="mb-6 text-center">
              <div className="font-display mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5C518] text-base font-extrabold text-[#0B0B0E]">
                VB
              </div>
              <h1 className="font-display text-2xl font-bold text-white">
                {authMode === "login" ? "Entre na sua conta" : "Crie sua conta"}
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Acompanhe seus pedidos em tempo real e salve seu endereço em São Paulo.
              </p>
            </div>

            <div className="rounded-2xl border border-[#23232A] bg-[#141418] p-5 sm:p-6">
              {/* Tabs */}
              <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0B0B0E] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthError(null);
                  }}
                  className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                    authMode === "login"
                      ? "bg-[#1E1E26] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setAuthError(null);
                  }}
                  className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                    authMode === "register"
                      ? "bg-[#1E1E26] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Criar conta
                </button>
              </div>

              {authError && (
                <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{authError}</span>
                </div>
              )}

              {authMode === "login" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      E-mail
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      Senha
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Sua senha"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white disabled:opacity-60"
                  >
                    {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      Nome completo
                    </label>
                    <input
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Ex: Lucas Oliveira"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      E-mail
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      WhatsApp
                    </label>
                    <input
                      required
                      inputMode="tel"
                      value={regWhatsapp}
                      onChange={(e) => setRegWhatsapp(maskWhatsApp(e.target.value))}
                      placeholder="(11) 99999-9999"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      Senha (mínimo 6 caracteres)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Crie uma senha"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white disabled:opacity-60"
                  >
                    {authBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Criar conta grátis"
                    )}
                  </button>
                </form>
              )}
            </div>

            <p className="mt-5 text-center text-xs text-zinc-400">
              Fez pedido sem login?{" "}
              <Link
                href="/rastrear"
                className="font-semibold text-[#F5C518] underline underline-offset-4 hover:text-white"
              >
                Rastreie pelo código do pedido
              </Link>
            </p>
          </div>
        ) : (
          /* LOGGED IN: ACCOUNT DASHBOARD WITH TABS */
          <div className="space-y-6">
            {/* User Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#23232A] bg-[#141418] p-5">
              <div className="flex items-center gap-3.5">
                <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F5C518] text-base font-extrabold text-[#0B0B0E]">
                  {user.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() || "")
                    .join("")}
                </div>
                <div>
                  <h1 className="font-display text-xl font-bold text-white">{user.name}</h1>
                  <p className="text-xs text-zinc-400">
                    {user.email} • {user.whatsapp}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2A33] bg-[#1A1A20] px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-red-500/40 hover:text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#23232A] pb-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    activeTab === "orders"
                      ? "bg-[#F5C518] text-[#0B0B0E]"
                      : "border border-[#23232A] bg-[#141418] text-zinc-300 hover:text-white"
                  }`}
                >
                  <Package className="h-4 w-4" />
                  Meus Pedidos
                  <span
                    className={`price-num rounded px-1.5 text-[11px] font-bold ${
                      activeTab === "orders"
                        ? "bg-black/20 text-[#0B0B0E]"
                        : "bg-[#23232C] text-zinc-300"
                    }`}
                  >
                    {orders.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    activeTab === "profile"
                      ? "bg-[#F5C518] text-[#0B0B0E]"
                      : "border border-[#23232A] bg-[#141418] text-zinc-300 hover:text-white"
                  }`}
                >
                  <User className="h-4 w-4" />
                  Meus Dados
                </button>
              </div>

              {activeTab === "orders" && (
                <button
                  type="button"
                  onClick={() => void loadOrders(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#23232A] bg-[#141418] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:text-white"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? "animate-spin" : ""}`} />
                  Atualizar
                </button>
              )}
            </div>

            {/* TAB 1: MEUS PEDIDOS */}
            {activeTab === "orders" && (
              <section className="space-y-4">
                {ordersLoading && orders.length === 0 ? (
                  <div className="flex items-center justify-center rounded-2xl border border-[#23232A] bg-[#141418] py-16">
                    <Loader2 className="h-6 w-6 animate-spin text-[#F5C518]" />
                  </div>
                ) : orders.length === 0 ? (
                  <div className="rounded-2xl border border-[#23232A] bg-[#141418] p-10 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#1E1E26] text-zinc-400">
                      <Package className="h-6 w-6" />
                    </div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Você ainda não fez nenhum pedido
                    </h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Assim que finalizar um pedido logado, ele aparecerá aqui com código de
                      rastreio e status em tempo real.
                    </p>
                    <Link
                      href="/"
                      className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#22C55E] px-5 py-2.5 text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white"
                    >
                      Explorar cardápio
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                ) : (
                  orders.map((order) => {
                    const meta =
                      ORDER_STATUS_META[order.orderStatus] ??
                      ORDER_STATUS_META.AWAITING_PAYMENT;
                    const isCopied = copiedCode === order.trackingCode;

                    return (
                      <article
                        key={order.id}
                        className="rounded-2xl border border-[#23232A] bg-[#141418] p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#23232A] pb-3.5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-lg font-bold text-white">
                                Pedido {order.orderNumber}
                              </span>
                              <span
                                className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                              <Clock className="h-3.5 w-3.5" />
                              {formatSPDateTime(order.createdAt)} •{" "}
                              {order.paymentMethod === "PIX"
                                ? "Pix"
                                : `Cartão ${order.cardBrand || ""}${
                                    order.cardLast4 ? ` •••• ${order.cardLast4}` : ""
                                  }`}
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            <span className="price-num block text-lg font-bold text-[#F5C518]">
                              {formatBRL(order.totalCents)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyCode(order.trackingCode)}
                              className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-[#2A2A33] bg-[#0B0B0E] px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-200 transition hover:border-[#F5C518]"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3 w-3 text-[#4ADE80]" />
                                  Copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3 text-[#F5C518]" />
                                  {order.trackingCode}
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Live Step Progress */}
                        {meta.step >= 0 && (
                          <div className="mt-4 grid grid-cols-4 gap-2">
                            {MINI_STEPS.map((st, idx) => {
                              const Icon = st.icon;
                              const done = meta.step >= idx;
                              return (
                                <div key={st.label} className="flex flex-col items-center gap-1">
                                  <div
                                    className={`flex h-7 w-7 items-center justify-center rounded-full border ${
                                      done
                                        ? "border-[#22C55E] bg-[#22C55E] text-[#0B0B0E]"
                                        : "border-[#2A2A33] bg-[#0B0B0E] text-zinc-500"
                                    }`}
                                  >
                                    <Icon className="h-3.5 w-3.5" />
                                  </div>
                                  <span
                                    className={`text-[11px] font-medium ${
                                      done ? "text-[#4ADE80]" : "text-zinc-500"
                                    }`}
                                  >
                                    {st.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Items */}
                        <div className="mt-4 space-y-1.5 rounded-xl bg-[#0B0B0E]/65 p-3.5 text-xs">
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-start justify-between gap-2 text-zinc-300"
                            >
                              <span>
                                <strong className="text-white">{item.quantity}x</strong>{" "}
                                {item.productName}
                                {item.flavorVariant ? ` (${item.flavorVariant})` : ""}
                                {item.energyDrink || item.iceFlavor ? (
                                  <span className="text-zinc-500">
                                    {" "}
                                    — {[item.energyDrink, item.iceFlavor]
                                      .filter(Boolean)
                                      .join(" • ")}
                                  </span>
                                ) : null}
                              </span>
                              <span className="price-num shrink-0 font-semibold text-zinc-200">
                                {formatBRL(item.totalPriceCents)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                            <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                            {order.street}, {order.number} — {order.neighborhood}
                          </p>
                          <Link
                            href={`/pedido/${order.publicId}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F1F27] px-3.5 py-2 text-xs font-semibold text-white border border-[#2E2E38] transition hover:border-[#22C55E] hover:bg-[#22C55E] hover:text-[#0B0B0E]"
                          >
                            Acompanhar pedido
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            )}

            {/* TAB 2: MEUS DADOS */}
            {activeTab === "profile" && (
              <form
                onSubmit={handleSaveProfile}
                className="space-y-4 rounded-2xl border border-[#23232A] bg-[#141418] p-5 sm:p-6"
              >
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Dados pessoais e endereço padrão
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Essas informações são preenchidas automaticamente no seu próximo checkout.
                  </p>
                </div>

                {profileFeedback && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                      profileFeedback.type === "ok"
                        ? "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#4ADE80]"
                        : "border-red-500/35 bg-red-500/10 text-red-200"
                    }`}
                  >
                    {profileFeedback.text}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Nome completo
                    </label>
                    <input
                      required
                      value={profileForm.name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, name: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      WhatsApp
                    </label>
                    <input
                      required
                      inputMode="tel"
                      value={profileForm.whatsapp}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          whatsapp: maskWhatsApp(e.target.value),
                        }))
                      }
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      CPF (opcional)
                    </label>
                    <input
                      inputMode="numeric"
                      value={profileForm.cpf}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, cpf: maskCPF(e.target.value) }))
                      }
                      placeholder="000.000.000-00"
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      CEP (São Paulo - SP)
                    </label>
                    <div className="relative">
                      <input
                        inputMode="numeric"
                        value={profileForm.cep}
                        onChange={(e) => void handleCepLookup(e.target.value)}
                        placeholder="01310-100"
                        className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 pr-10 text-sm text-white outline-none focus:border-[#F5C518]"
                      />
                      {loadingCep && (
                        <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-[#F5C518]" />
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Rua / Avenida
                    </label>
                    <input
                      value={profileForm.street}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, street: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Número
                    </label>
                    <input
                      value={profileForm.number}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, number: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Bairro
                    </label>
                    <input
                      value={profileForm.neighborhood}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, neighborhood: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-zinc-300">
                      Complemento / Bloco
                    </label>
                    <input
                      value={profileForm.complement}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, complement: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Ponto de referência
                  </label>
                  <input
                    value={profileForm.reference}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, reference: e.target.value }))
                    }
                    className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#F5C518]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#22C55E] px-5 text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white disabled:opacity-60"
                >
                  {profileSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Salvar alterações
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ContaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
          <Loader2 className="h-7 w-7 animate-spin text-[#F5C518]" />
        </div>
      }
    >
      <ContaContent />
    </Suspense>
  );
}
