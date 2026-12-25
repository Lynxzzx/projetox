"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  QrCode,
  ShieldCheck,
  User,
  Zap,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { trackMetaEvent } from "@/lib/meta-pixel";
import { getCheckoutAttributionPayload } from "@/lib/meta-attribution";
import {
  detectCardBrand,
  digitsOnly,
  formatBRL,
  isSaoPauloCapital,
  isValidCPF,
  maskCardExpiry,
  maskCardNumber,
  maskCEP,
  maskCPF,
  maskWhatsApp,
} from "@/lib/format";

interface AddressForm {
  customerName: string;
  customerWhatsapp: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  reference: string;
}

interface PixChargeResponse {
  publicId: string;
  orderNumber: string;
  trackingCode?: string;
  totalCents: number;
  pixCopyPaste: string;
  pixQrCodeBase64: string;
  demoMode: boolean;
}

const ALLOW_OUTSIDE_SP = process.env.NEXT_PUBLIC_ALLOW_OUTSIDE_SP === "true";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotalCents, isHydrated, clearCart } = useCart();
  const { user } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState<string | null>(null);
  const [loadingCep, setLoadingCep] = useState(false);
  const [cepFeedback, setCepFeedback] = useState<{
    type: "ok" | "warn" | "error";
    text: string;
  } | null>(null);

  const [address, setAddress] = useState<AddressForm>({
    customerName: "",
    customerWhatsapp: "",
    cep: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "São Paulo",
    state: "SP",
    reference: "",
  });

  // Payment method state
  const [method, setMethod] = useState<"PIX" | "CREDIT_CARD">("PIX");
  const [pixCpf, setPixCpf] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pixCharge, setPixCharge] = useState<PixChargeResponse | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [simulatingPix, setSimulatingPix] = useState(false);

  // Card form state
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardCpf, setCardCpf] = useState("");
  const [installments, setInstallments] = useState(1);
  const hasTrackedCheckoutRef = useRef(false);

  useEffect(() => {
    if (!isHydrated || items.length === 0 || hasTrackedCheckoutRef.current) return;
    hasTrackedCheckoutRef.current = true;
    trackMetaEvent("InitiateCheckout", {
      content_ids: items.map((i) => i.productId),
      content_type: "product",
      contents: items.map((i) => ({
        id: i.productId,
        quantity: i.quantity,
        item_price: Number((i.unitPriceCents / 100).toFixed(2)),
      })),
      num_items: items.reduce((sum, i) => sum + i.quantity, 0),
      value: Number((subtotalCents / 100).toFixed(2)),
      currency: "BRL",
    });
  }, [isHydrated, items, subtotalCents]);

  // Auto-prefill checkout fields when user is logged in
  useEffect(() => {
    if (!user) return;
    setAddress((prev) => ({
      customerName: prev.customerName || user.name || "",
      customerWhatsapp: prev.customerWhatsapp || user.whatsapp || "",
      cep: prev.cep || (user.cep ? maskCEP(user.cep) : ""),
      street: prev.street || user.street || "",
      number: prev.number || user.number || "",
      complement: prev.complement || user.complement || "",
      neighborhood: prev.neighborhood || user.neighborhood || "",
      city: user.city || prev.city || "São Paulo",
      state: user.state || prev.state || "SP",
      reference: prev.reference || user.reference || "",
    }));
    if (user.cpf) {
      const formatted = maskCPF(user.cpf);
      setPixCpf((prev) => prev || formatted);
      setCardCpf((prev) => prev || formatted);
    }
  }, [user]);

  const fetchViaCep = useCallback(async (cepRaw: string) => {
    const d = digitsOnly(cepRaw);
    if (d.length !== 8) return;

    setLoadingCep(true);
    setCepFeedback(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const data = (await res.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };

      if (data.erro) {
        setCepFeedback({
          type: "error",
          text: "CEP não encontrado. Verifique os números e tente novamente.",
        });
        return;
      }

      const city = data.localidade || "";
      const state = data.uf || "";

      setAddress((prev) => ({
        ...prev,
        street: data.logradouro || prev.street,
        neighborhood: data.bairro || prev.neighborhood,
        city,
        state,
      }));

      if (isSaoPauloCapital(city, state, d)) {
        setCepFeedback({
          type: "ok",
          text: `CEP de São Paulo - Capital confirmado! Você tem Frete Grátis (20 a 40 min).`,
        });
      } else if (ALLOW_OUTSIDE_SP) {
        setCepFeedback({
          type: "warn",
          text: `Atenção: ${city} - ${state} fica fora de São Paulo - Capital. Pedido liberado em modo especial.`,
        });
      } else {
        setCepFeedback({
          type: "error",
          text: `Ops! O CEP é de ${city} - ${state}. No momento entregamos com Frete Grátis apenas em São Paulo - Capital.`,
        });
      }
    } catch {
      setCepFeedback({
        type: "warn",
        text: "Não foi possível consultar o ViaCEP agora. Preencha o endereço manualmente.",
      });
    } finally {
      setLoadingCep(false);
    }
  }, []);

  const handleCepChange = (value: string) => {
    const masked = maskCEP(value);
    setAddress((prev) => ({ ...prev, cep: masked }));
    if (digitsOnly(masked).length === 8) {
      void fetchViaCep(masked);
    } else {
      setCepFeedback(null);
    }
  };

  // Poll Pix payment every 5 seconds once QR code is generated
  useEffect(() => {
    if (!pixCharge) return;

    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/orders/${pixCharge.publicId}/status`);
        if (!res.ok) return;
        const data = (await res.json()) as { paymentStatus?: string };
        if (active && data.paymentStatus === "PAID") {
          clearCart();
          router.replace(`/pedido/${pixCharge.publicId}`);
        }
      } catch {
        // retry on next interval
      }
    };

    const interval = setInterval(checkStatus, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [pixCharge, clearCart, router]);

  const buildApiItems = () =>
    items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      variantId: item.variantId ?? null,
      energyOptionId: item.energyOptionId ?? null,
      energySubFlavor: item.energySubFlavor ?? null,
      iceOptionId: item.iceOptionId ?? null,
      addonIds: item.addons.map((a) => a.id),
      notes: item.notes ?? null,
    }));

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (address.customerName.trim().length < 3) {
      setError("Informe seu nome completo.");
      return;
    }
    if (digitsOnly(address.customerWhatsapp).length < 10) {
      setError("Informe um WhatsApp válido com DDD.");
      return;
    }
    if (digitsOnly(address.cep).length !== 8) {
      setError("Informe um CEP válido com 8 dígitos.");
      return;
    }
    if (!address.street.trim() || !address.number.trim() || !address.neighborhood.trim()) {
      setError("Preencha rua, número e bairro para entrega.");
      return;
    }
    if (!ALLOW_OUTSIDE_SP && !isSaoPauloCapital(address.city, address.state, address.cep)) {
      setError(
        "No momento entregamos apenas em São Paulo - Capital. Informe um CEP da capital."
      );
      return;
    }

    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleGeneratePix = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidCPF(pixCpf)) {
      setError("Informe um CPF válido para gerar a cobrança Pix.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: {
            ...address,
            customerCpf: digitsOnly(pixCpf),
          },
          items: buildApiItems(),
          attribution: getCheckoutAttributionPayload(),
        }),
      });

      const data = (await res.json()) as PixChargeResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível gerar o Pix.");
        return;
      }

      setPixCharge(data);
      trackMetaEvent("AddPaymentInfo", {
        content_ids: items.map((i) => i.productId),
        contents: items.map((i) => ({
          id: i.productId,
          quantity: i.quantity,
          item_price: Number((i.unitPriceCents / 100).toFixed(2)),
        })),
        num_items: items.reduce((sum, i) => sum + i.quantity, 0),
        value: Number((subtotalCents / 100).toFixed(2)),
        currency: "BRL",
        content_type: "product",
      });
    } catch {
      setError("Erro de conexão ao gerar o Pix. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyPix = async () => {
    if (!pixCharge?.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(pixCharge.pixCopyPaste);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2500);
    } catch {
      // fallback silently
    }
  };

  const handleSimulatePixPaid = async () => {
    if (!pixCharge) return;
    setSimulatingPix(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout/pix/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicId: pixCharge.publicId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Não foi possível simular pagamento.");
        return;
      }
      clearCart();
      router.replace(`/pedido/${pixCharge.publicId}`);
    } catch {
      setError("Erro ao simular pagamento.");
    } finally {
      setSimulatingPix(false);
    }
  };

  const handlePayCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (digitsOnly(cardNumber).length < 13) {
      setError("Número do cartão inválido.");
      return;
    }
    if (cardHolder.trim().length < 3) {
      setError("Informe o nome impresso no cartão.");
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
      setError("Validade inválida. Use MM/AA.");
      return;
    }
    if (digitsOnly(cardCvv).length < 3) {
      setError("CVV inválido.");
      return;
    }
    if (!isValidCPF(cardCpf)) {
      setError("Informe um CPF válido do titular.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address,
          items: buildApiItems(),
          card: {
            number: cardNumber,
            holderName: cardHolder,
            expiry: cardExpiry,
            cvv: cardCvv,
            cpf: cardCpf,
            installments,
          },
          attribution: getCheckoutAttributionPayload(),
        }),
      });

      const data = (await res.json()) as { publicId?: string; error?: string };
      if (!res.ok || !data.publicId) {
        setError(data.error || "Pagamento não autorizado. Verifique os dados do cartão.");
        return;
      }

      trackMetaEvent("AddPaymentInfo", {
        content_ids: items.map((i) => i.productId),
        contents: items.map((i) => ({
          id: i.productId,
          quantity: i.quantity,
          item_price: Number((i.unitPriceCents / 100).toFixed(2)),
        })),
        num_items: items.reduce((sum, i) => sum + i.quantity, 0),
        value: Number((subtotalCents / 100).toFixed(2)),
        currency: "BRL",
        content_type: "product",
      });
      clearCart();
      router.replace(`/pedido/${data.publicId}`);
    } catch {
      setError("Erro ao processar cartão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0E]">
        <Loader2 className="h-7 w-7 animate-spin text-[#FACC15]" />
      </div>
    );
  }

  if (items.length === 0 && !pixCharge) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0E] p-6 text-center">
        <div className="max-w-sm rounded-3xl border border-[#23232A] bg-[#141418] p-8">
          <h1 className="text-xl font-extrabold text-white">Sua sacola está vazia</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Adicione um copão, combo ou cerveja gelada antes de finalizar o pedido.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#FACC15] px-5 py-3 text-sm font-extrabold text-[#0D0D0F]"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao cardápio
          </Link>
        </div>
      </div>
    );
  }

  const cardBrand = detectCardBrand(cardNumber);

  return (
    <div className="min-h-screen bg-[#0B0B0E] pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#23232A] bg-[#0B0B0E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-zinc-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            Cardápio
          </Link>
          <div className="flex items-center gap-2 text-xs font-bold text-[#4ADE80]">
            <Lock className="h-3.5 w-3.5" />
            Checkout Seguro MisticPay
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6">
        {/* Step Indicator */}
        <div className="mb-6 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={Boolean(pixCharge)}
            onClick={() => setStep(1)}
            className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
              step === 1
                ? "border-[#FACC15] bg-[#FACC15]/10"
                : "border-[#22C55E]/40 bg-[#22C55E]/10"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                step === 1
                  ? "bg-[#FACC15] text-[#0D0D0F]"
                  : "bg-[#22C55E] text-[#0D0D0F]"
              }`}
            >
              {step === 1 ? "1" : <Check className="h-4 w-4 stroke-[3]" />}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase text-zinc-400">Etapa 1</p>
              <p className="text-xs font-extrabold text-white">Endereço em SP</p>
            </div>
          </button>

          <div
            className={`flex items-center gap-2.5 rounded-2xl border p-3 ${
              step === 2
                ? "border-[#FACC15] bg-[#FACC15]/10"
                : "border-[#23232A] bg-[#141418]"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                step === 2
                  ? "bg-[#FACC15] text-[#0D0D0F]"
                  : "bg-zinc-800 text-zinc-400"
              }`}
            >
              2
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase text-zinc-400">Etapa 2</p>
              <p className="text-xs font-extrabold text-white">Pix ou Cartão</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Forms */}
          <div className="lg:col-span-7">
            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {step === 1 && (
              <form
                onSubmit={handleNextStep}
                className="space-y-4 rounded-3xl border border-[#23232A] bg-[#141418] p-5"
              >
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[#FACC15]" />
                  <h1 className="text-lg font-extrabold text-white">
                    Onde vamos entregar seu pedido?
                  </h1>
                </div>

                {user ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-3.5 py-2.5 text-xs text-[#4ADE80]">
                    <User className="h-4 w-4 shrink-0" />
                    <span>
                      Pedido vinculado à sua conta (<strong>{user.name}</strong>) — acompanhe em{" "}
                      <strong>Meus Pedidos</strong>.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2A2A33] bg-[#0B0B0E] px-3.5 py-2.5 text-xs text-zinc-300">
                    <span>Tem conta? Entre para salvar este pedido em Meus Pedidos.</span>
                    <Link
                      href="/conta?next=/checkout"
                      className="font-semibold text-[#F5C518] underline underline-offset-4 hover:text-white"
                    >
                      Entrar / Criar conta
                    </Link>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      Seu nome completo *
                    </label>
                    <input
                      required
                      value={address.customerName}
                      onChange={(e) =>
                        setAddress((p) => ({ ...p, customerName: e.target.value }))
                      }
                      placeholder="Ex: Lucas Silva"
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      WhatsApp (obrigatório) *
                    </label>
                    <input
                      required
                      inputMode="tel"
                      value={address.customerWhatsapp}
                      onChange={(e) =>
                        setAddress((p) => ({
                          ...p,
                          customerWhatsapp: maskWhatsApp(e.target.value),
                        }))
                      }
                      placeholder="(11) 99999-9999"
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                    <p className="mt-1 text-[10px] text-zinc-500">
                      Para o motoboy avisar quando chegar.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      CEP (São Paulo - SP) *
                    </label>
                    <div className="relative">
                      <input
                        required
                        inputMode="numeric"
                        value={address.cep}
                        onChange={(e) => handleCepChange(e.target.value)}
                        placeholder="01310-100"
                        className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 pr-10 text-sm text-white outline-none focus:border-[#FACC15]"
                      />
                      {loadingCep && (
                        <Loader2 className="absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 animate-spin text-[#FACC15]" />
                      )}
                    </div>
                  </div>
                </div>

                {cepFeedback && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      cepFeedback.type === "ok"
                        ? "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#4ADE80]"
                        : cepFeedback.type === "warn"
                          ? "border-[#FACC15]/40 bg-[#FACC15]/10 text-[#FACC15]"
                          : "border-red-500/40 bg-red-500/10 text-red-300"
                    }`}
                  >
                    {cepFeedback.text}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      Rua / Avenida *
                    </label>
                    <input
                      required
                      value={address.street}
                      onChange={(e) => setAddress((p) => ({ ...p, street: e.target.value }))}
                      placeholder="Avenida Paulista"
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      Número *
                    </label>
                    <input
                      required
                      value={address.number}
                      onChange={(e) => setAddress((p) => ({ ...p, number: e.target.value }))}
                      placeholder="1578"
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      Bairro *
                    </label>
                    <input
                      required
                      value={address.neighborhood}
                      onChange={(e) =>
                        setAddress((p) => ({ ...p, neighborhood: e.target.value }))
                      }
                      placeholder="Bela Vista"
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      Complemento / Bloco / Apto
                    </label>
                    <input
                      value={address.complement}
                      onChange={(e) =>
                        setAddress((p) => ({ ...p, complement: e.target.value }))
                      }
                      placeholder="Apto 42, Bloco B"
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3.5">
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-bold text-zinc-300">
                      Cidade *
                    </label>
                    <input
                      required
                      value={address.city}
                      onChange={(e) => setAddress((p) => ({ ...p, city: e.target.value }))}
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-300">UF *</label>
                    <input
                      required
                      maxLength={2}
                      value={address.state}
                      onChange={(e) =>
                        setAddress((p) => ({
                          ...p,
                          state: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-center text-sm uppercase text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-300">
                    Ponto de Referência
                  </label>
                  <input
                    value={address.reference}
                    onChange={(e) =>
                      setAddress((p) => ({ ...p, reference: e.target.value }))
                    }
                    placeholder="Ex: Em frente ao metrô, portão preto..."
                    className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] text-sm font-extrabold text-[#0D0D0F] shadow-lg shadow-[#22C55E]/20 transition hover:brightness-110 active:scale-[0.99]"
                >
                  Ir para Pagamento
                  <ArrowRight className="h-4.5 w-4.5" />
                </button>
              </form>
            )}

            {step === 2 && (
              <div className="space-y-4 rounded-3xl border border-[#23232A] bg-[#141418] p-5">
                <div className="flex items-center justify-between">
                  <h1 className="text-lg font-extrabold text-white">
                    Pagamento via MisticPay
                  </h1>
                  <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-1 text-[10px] font-bold text-[#4ADE80] uppercase">
                    Pix ou Cartão
                  </span>
                </div>

                {/* Method tabs */}
                {!pixCharge && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMethod("PIX");
                        setError(null);
                      }}
                      className={`flex items-center justify-center gap-2 rounded-2xl border py-3.5 text-sm font-extrabold transition ${
                        method === "PIX"
                          ? "border-[#22C55E] bg-[#22C55E]/15 text-[#4ADE80]"
                          : "border-[#23232A] bg-[#0B0B0E] text-zinc-400 hover:text-white"
                      }`}
                    >
                      <QrCode className="h-4.5 w-4.5" />
                      Pix Instantâneo
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMethod("CREDIT_CARD");
                        setError(null);
                      }}
                      className={`flex items-center justify-center gap-2 rounded-2xl border py-3.5 text-sm font-extrabold transition ${
                        method === "CREDIT_CARD"
                          ? "border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]"
                          : "border-[#23232A] bg-[#0B0B0E] text-zinc-400 hover:text-white"
                      }`}
                    >
                      <CreditCard className="h-4.5 w-4.5" />
                      Cartão de Crédito
                    </button>
                  </div>
                )}

                {/* PIX TAB */}
                {method === "PIX" && !pixCharge && (
                  <form onSubmit={handleGeneratePix} className="space-y-4">
                    <div className="rounded-2xl border border-[#22C55E]/25 bg-[#22C55E]/5 p-3.5 text-xs text-zinc-300">
                      <p className="font-bold text-[#4ADE80]">
                        Aprovação em segundos — seu copão vai para o preparo na hora!
                      </p>
                      <p className="mt-1 text-zinc-400">
                        Informe seu CPF para emissão do QR Code Pix pela MisticPay.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-zinc-300">
                        CPF do pagador *
                      </label>
                      <input
                        required
                        inputMode="numeric"
                        value={pixCpf}
                        onChange={(e) => setPixCpf(maskCPF(e.target.value))}
                        placeholder="000.000.000-00"
                        className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#22C55E]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] text-sm font-extrabold text-[#0D0D0F] shadow-lg shadow-[#22C55E]/25 transition hover:brightness-110 disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4.5 w-4.5 animate-spin" />
                          Gerando QR Code Pix...
                        </>
                      ) : (
                        <>
                          <QrCode className="h-4.5 w-4.5" />
                          Gerar Pix — {formatBRL(subtotalCents)}
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* PIX QR DISPLAY */}
                {method === "PIX" && pixCharge && (
                  <div className="space-y-4 text-center">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/40 bg-[#FACC15]/10 px-3.5 py-1.5 text-xs font-bold text-[#FACC15]">
                      <Clock className="h-3.5 w-3.5 animate-pulse" />
                      Pedido {pixCharge.orderNumber} aguardando pagamento Pix
                    </div>

                    {pixCharge.trackingCode && (
                      <p className="font-mono text-xs font-semibold text-zinc-300">
                        Código de rastreio:{" "}
                        <span className="text-[#F5C518]">{pixCharge.trackingCode}</span>
                      </p>
                    )}

                    <div className="mx-auto w-fit rounded-3xl bg-white p-4 shadow-xl">
                      <img
                        src={pixCharge.pixQrCodeBase64}
                        alt="QR Code Pix"
                        className="h-56 w-56 object-contain"
                      />
                    </div>

                    <p className="text-lg font-black text-white">
                      {formatBRL(pixCharge.totalCents)}
                    </p>

                    <div className="space-y-2 text-left">
                      <label className="block text-[11px] font-bold uppercase text-zinc-400">
                        Código Pix Copia e Cola
                      </label>
                      <div className="flex gap-2">
                        <input
                          readOnly
                          value={pixCharge.pixCopyPaste}
                          className="h-11 min-w-0 flex-1 rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3 text-xs text-zinc-300 outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleCopyPix}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#0D0D0F] transition hover:brightness-105"
                        >
                          {copiedPix ? (
                            <>
                              <Check className="h-4 w-4" />
                              Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-2 rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3 py-2.5 text-xs text-zinc-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
                      Verificando pagamento automaticamente a cada 5 segundos...
                    </div>

                    {pixCharge.demoMode && (
                      <div className="rounded-2xl border border-[#FACC15]/40 bg-[#FACC15]/10 p-3.5">
                        <p className="text-[11px] font-bold text-[#FACC15]">
                          Modo Demonstração ativo (chaves MisticPay não configuradas)
                        </p>
                        <button
                          type="button"
                          disabled={simulatingPix}
                          onClick={handleSimulatePixPaid}
                          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] py-2.5 text-xs font-extrabold text-[#0D0D0F] transition hover:brightness-110 disabled:opacity-60"
                        >
                          {simulatingPix ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          Simular Pagamento Pix Confirmado
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* CREDIT CARD TAB */}
                {method === "CREDIT_CARD" && (
                  <form onSubmit={handlePayCard} className="space-y-3.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-xs font-bold text-zinc-300">
                          Número do Cartão *
                        </label>
                        {digitsOnly(cardNumber).length >= 2 && (
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-[#FACC15]">
                            {cardBrand}
                          </span>
                        )}
                      </div>
                      <input
                        required
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(maskCardNumber(e.target.value))}
                        placeholder="0000 0000 0000 0000"
                        className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm tracking-wider text-white outline-none focus:border-[#FACC15]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-zinc-300">
                        Nome impresso no cartão *
                      </label>
                      <input
                        required
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        placeholder="LUCAS SILVA"
                        className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm uppercase text-white outline-none focus:border-[#FACC15]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-zinc-300">
                          Validade (MM/AA) *
                        </label>
                        <input
                          required
                          inputMode="numeric"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(maskCardExpiry(e.target.value))}
                          placeholder="12/29"
                          className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-zinc-300">
                          CVV *
                        </label>
                        <input
                          required
                          inputMode="numeric"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(digitsOnly(e.target.value).slice(0, 4))}
                          placeholder="123"
                          className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-zinc-300">
                          CPF do Titular *
                        </label>
                        <input
                          required
                          inputMode="numeric"
                          value={cardCpf}
                          onChange={(e) => setCardCpf(maskCPF(e.target.value))}
                          placeholder="000.000.000-00"
                          className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3.5 text-sm text-white outline-none focus:border-[#FACC15]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-zinc-300">
                          Parcelamento
                        </label>
                        <select
                          value={installments}
                          onChange={(e) => setInstallments(Number(e.target.value))}
                          className="h-11 w-full rounded-xl border border-[#23232A] bg-[#0B0B0E] px-3 text-sm text-white outline-none focus:border-[#FACC15]"
                        >
                          <option value={1}>1x de {formatBRL(subtotalCents)} sem juros</option>
                          <option value={2}>
                            2x de {formatBRL(Math.ceil(subtotalCents / 2))} sem juros
                          </option>
                          <option value={3}>
                            3x de {formatBRL(Math.ceil(subtotalCents / 3))} sem juros
                          </option>
                        </select>
                      </div>
                    </div>

                    <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
                      Dados enviados com segurança para a MisticPay. Não armazenamos seu cartão.
                    </p>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] text-sm font-extrabold text-[#0D0D0F] shadow-lg shadow-[#22C55E]/25 transition hover:brightness-110 disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4.5 w-4.5 animate-spin" />
                          Processando cartão...
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          Pagar {formatBRL(subtotalCents)}
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Right column: Order Summary */}
          <aside className="lg:col-span-5">
            <div className="sticky top-20 rounded-3xl border border-[#23232A] bg-[#141418] p-5">
              <h2 className="text-base font-extrabold text-white">Resumo do Pedido</h2>

              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-2 border-b border-[#23232A]/70 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white">
                        {item.quantity}x {item.productName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {[
                          item.variantLabel,
                          item.energyLabel,
                          item.iceLabel,
                          ...item.addons.map((a) => `+${a.label}`),
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                      {item.notes && (
                        <p className="mt-0.5 text-[10px] font-medium text-[#FACC15]">
                          Obs: {item.notes}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-zinc-200">
                      {formatBRL(item.unitPriceCents * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2 border-t border-[#23232A] pt-4 text-sm">
                <div className="flex justify-between text-zinc-400">
                  <span>Subtotal</span>
                  <span>{formatBRL(subtotalCents)}</span>
                </div>
                <div className="flex items-center justify-between text-[#4ADE80]">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Bike className="h-4 w-4" />
                    Taxa de Entrega
                  </span>
                  <span className="font-extrabold">GRÁTIS (R$ 0,00)</span>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl bg-[#FACC15]/10 px-3 py-2 text-xs font-bold text-[#FACC15]">
                  <Zap className="h-3.5 w-3.5 fill-[#FACC15]" />
                  Previsão: 20 a 40 min em São Paulo - Capital
                </div>
                <div className="flex justify-between border-t border-[#23232A] pt-3 text-lg font-black text-white">
                  <span>Total</span>
                  <span className="text-[#FACC15]">{formatBRL(subtotalCents)}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
