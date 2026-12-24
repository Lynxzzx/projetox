import { digitsOnly, isSaoPauloCapital } from "./format";

export interface CheckoutAddressInput {
  customerName: string;
  customerWhatsapp: string;
  customerCpf?: string;
  cep: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  reference?: string;
}

export function validateCheckoutAddress(
  raw: Partial<CheckoutAddressInput>
): { ok: true; data: CheckoutAddressInput } | { ok: false; error: string } {
  const customerName = (raw.customerName || "").trim();
  const customerWhatsapp = (raw.customerWhatsapp || "").trim();
  const waDigits = digitsOnly(customerWhatsapp);
  const cep = digitsOnly(raw.cep || "");
  const street = (raw.street || "").trim();
  const number = (raw.number || "").trim();
  const neighborhood = (raw.neighborhood || "").trim();
  const city = (raw.city || "").trim();
  const state = (raw.state || "").trim().toUpperCase();

  if (customerName.length < 3) {
    return { ok: false, error: "Informe seu nome completo." };
  }
  if (waDigits.length < 10 || waDigits.length > 13) {
    return { ok: false, error: "Informe um WhatsApp válido com DDD (ex: 11 99999-9999)." };
  }
  if (cep.length !== 8) {
    return { ok: false, error: "Informe um CEP válido com 8 dígitos." };
  }
  if (street.length < 2) {
    return { ok: false, error: "Informe a rua / avenida." };
  }
  if (number.length < 1) {
    return { ok: false, error: "Informe o número do endereço." };
  }
  if (neighborhood.length < 2) {
    return { ok: false, error: "Informe o bairro." };
  }
  if (!city || !state) {
    return { ok: false, error: "Cidade e UF são obrigatórios." };
  }

  const allowOutsideSP = process.env.NEXT_PUBLIC_ALLOW_OUTSIDE_SP === "true";
  if (!allowOutsideSP && !isSaoPauloCapital(city, state, cep)) {
    return {
      ok: false,
      error:
        "No momento entregamos com Frete Grátis apenas em São Paulo - Capital. Verifique o CEP informado.",
    };
  }

  return {
    ok: true,
    data: {
      customerName: customerName.slice(0, 120),
      customerWhatsapp: customerWhatsapp.slice(0, 20),
      customerCpf: raw.customerCpf ? digitsOnly(raw.customerCpf).slice(0, 11) : undefined,
      cep,
      street: street.slice(0, 160),
      number: number.slice(0, 24),
      complement: (raw.complement || "").trim().slice(0, 120) || undefined,
      neighborhood: neighborhood.slice(0, 100),
      city: city.slice(0, 80),
      state: state.slice(0, 2),
      reference: (raw.reference || "").trim().slice(0, 180) || undefined,
    },
  };
}

export function buildWebhookCallbackUrl(): string | undefined {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  const secret = (process.env.MISTICPAY_WEBHOOK_SECRET || "").trim();
  if (!baseUrl || baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1")) {
    return undefined;
  }
  return `${baseUrl}/api/webhooks/misticpay${secret ? `?secret=${encodeURIComponent(secret)}` : ""}`;
}
