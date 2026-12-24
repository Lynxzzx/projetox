import crypto from "crypto";
import QRCode from "qrcode";
import { detectCardBrand, digitsOnly } from "./format";

const DEFAULT_API_URL = "https://api.misticpay.com";

export interface PixChargeInput {
  amountCents: number;
  payerName: string;
  payerDocument: string; // CPF digits
  description: string;
  transactionId: string;
  webhookUrl?: string;
}

export interface PixChargeResult {
  transactionId: string;
  copyPaste: string;
  qrCodeBase64: string;
  demoMode: boolean;
}

export interface CardChargeInput {
  amountCents: number;
  payerName: string;
  payerDocument: string;
  description: string;
  transactionId: string;
  installments: number;
  card: {
    number: string;
    holderName: string;
    expiry: string; // MM/YY
    cvv: string;
  };
}

export interface CardChargeResult {
  approved: boolean;
  transactionId: string;
  cardLast4: string;
  cardBrand: string;
  demoMode: boolean;
  errorMessage?: string;
}

function getConfig() {
  const apiUrl = (process.env.MISTICPAY_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
  const apiKey = (process.env.MISTICPAY_API_KEY || "").trim();
  const secretKey = (process.env.MISTICPAY_SECRET_KEY || "").trim();
  const webhookSecret = (process.env.MISTICPAY_WEBHOOK_SECRET || "").trim();
  const cardEndpoint = (process.env.MISTICPAY_CARD_ENDPOINT || "/api/transactions/card").trim();
  return { apiUrl, apiKey, secretKey, webhookSecret, cardEndpoint };
}

export function isDemoMode(): boolean {
  const { apiKey, secretKey } = getConfig();
  if (process.env.MISTICPAY_DEMO_MODE === "true") return true;
  if (!apiKey || !secretKey) return true;
  return false;
}

function buildBasicAuthHeader(apiKey: string, secretKey: string): string {
  const token = Buffer.from(`${apiKey}:${secretKey}`).toString("base64");
  return `Basic ${token}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function buildDemoPixEmv(amountCents: number, txId: string): string {
  const amount = (amountCents / 100).toFixed(2);
  const amountField = `54${String(amount.length).padStart(2, "0")}${amount}`;
  const cleanTx = txId.replace(/[^A-Za-z0-9]/g, "").slice(0, 20) || "ADEGA011";
  const txSubField = `05${String(cleanTx.length).padStart(2, "0")}${cleanTx}`;
  const additionalField = `62${String(txSubField.length).padStart(2, "0")}${txSubField}`;
  const merchantKey = "adega011@demo.pix";
  const gui = "0014BR.GOV.BCB.PIX";
  const keyField = `01${String(merchantKey.length).padStart(2, "0")}${merchantKey}`;
  const merchantInfoContent = `${gui}${keyField}`;
  const merchantInfo = `26${String(merchantInfoContent.length).padStart(2, "0")}${merchantInfoContent}`;
  const body = `000201${merchantInfo}520400005303986${amountField}5802BR5913VELUXA BEBIDA6009SAO PAULO${additionalField}6304`;
  return `${body}${crc16Ccitt(body)}`;
}

async function generateQrDataUrl(copyPaste: string): Promise<string> {
  return QRCode.toDataURL(copyPaste, {
    width: 320,
    margin: 2,
    color: {
      dark: "#0D0D0F",
      light: "#FFFFFF",
    },
  });
}

export async function createPixCharge(input: PixChargeInput): Promise<PixChargeResult> {
  const config = getConfig();

  if (isDemoMode()) {
    const copyPaste = buildDemoPixEmv(input.amountCents, input.transactionId);
    const qrCodeBase64 = await generateQrDataUrl(copyPaste);
    return {
      transactionId: input.transactionId,
      copyPaste,
      qrCodeBase64,
      demoMode: true,
    };
  }

  const amount = Number((input.amountCents / 100).toFixed(2));
  const payload = {
    amount,
    payerName: input.payerName,
    payerDocument: digitsOnly(input.payerDocument),
    description: input.description,
    transactionId: input.transactionId,
    ...(input.webhookUrl ? { projectWebhook: input.webhookUrl } : {}),
  };

  const response = await fetch(`${config.apiUrl}/api/transactions/create`, {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(config.apiKey, config.secretKey),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const msg =
      (typeof data.message === "string" && data.message) ||
      (typeof data.error === "string" && data.error) ||
      `MisticPay retornou HTTP ${response.status}`;
    throw new Error(msg);
  }

  const nested =
    data.data && typeof data.data === "object"
      ? (data.data as Record<string, unknown>)
      : data;

  const copyPaste =
    (typeof nested.copyPaste === "string" && nested.copyPaste) ||
    (typeof nested.pixCopyPaste === "string" && nested.pixCopyPaste) ||
    (typeof nested.emv === "string" && nested.emv) ||
    "";

  if (!copyPaste) {
    throw new Error("A MisticPay não retornou o código Pix copia e cola.");
  }

  let qrCodeBase64 =
    (typeof nested.qrCodeBase64 === "string" && nested.qrCodeBase64) ||
    (typeof nested.qrcodeBase64 === "string" && nested.qrcodeBase64) ||
    "";

  if (qrCodeBase64 && !qrCodeBase64.startsWith("data:")) {
    qrCodeBase64 = `data:image/png;base64,${qrCodeBase64}`;
  } else if (!qrCodeBase64) {
    qrCodeBase64 = await generateQrDataUrl(copyPaste);
  }

  const txId =
    (typeof nested.transactionId === "string" && nested.transactionId) ||
    (typeof nested.id === "string" && nested.id) ||
    input.transactionId;

  return {
    transactionId: txId,
    copyPaste,
    qrCodeBase64,
    demoMode: false,
  };
}

export async function checkPixTransaction(
  transactionId: string
): Promise<{ isPaid: boolean; status?: string } | null> {
  if (isDemoMode()) return null;
  const config = getConfig();

  try {
    const response = await fetch(`${config.apiUrl}/api/transactions/check`, {
      method: "POST",
      headers: {
        Authorization: buildBasicAuthHeader(config.apiKey, config.secretKey),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ transactionId }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) return null;
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const nested =
      data.data && typeof data.data === "object"
        ? (data.data as Record<string, unknown>)
        : data;
    const rawStatus = String(
      nested.transactionState || nested.status || data.status || ""
    ).toUpperCase();

    return {
      isPaid: isPaidStatusString(rawStatus),
      status: rawStatus || undefined,
    };
  } catch {
    return null;
  }
}

export async function createCardCharge(input: CardChargeInput): Promise<CardChargeResult> {
  const config = getConfig();
  const cardDigits = digitsOnly(input.card.number);
  const last4 = cardDigits.slice(-4);
  const brand = detectCardBrand(cardDigits);

  if (cardDigits.length < 13 || cardDigits.length > 16) {
    return {
      approved: false,
      transactionId: input.transactionId,
      cardLast4: last4,
      cardBrand: brand,
      demoMode: isDemoMode(),
      errorMessage: "Número do cartão inválido.",
    };
  }

  if (isDemoMode()) {
    // Allow testing declined card UX with a card ending in 0000
    if (last4 === "0000") {
      return {
        approved: false,
        transactionId: input.transactionId,
        cardLast4: last4,
        cardBrand: brand,
        demoMode: true,
        errorMessage: "Transação recusada pela operadora (simulação final 0000).",
      };
    }

    return {
      approved: true,
      transactionId: input.transactionId,
      cardLast4: last4,
      cardBrand: brand,
      demoMode: true,
    };
  }

  const [expMonth = "", expYearShort = ""] = input.card.expiry.split("/");
  const expYear = expYearShort.length === 2 ? `20${expYearShort}` : expYearShort;
  const amount = Number((input.amountCents / 100).toFixed(2));

  const endpoint = config.cardEndpoint.startsWith("http")
    ? config.cardEndpoint
    : `${config.apiUrl}${config.cardEndpoint.startsWith("/") ? "" : "/"}${config.cardEndpoint}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: buildBasicAuthHeader(config.apiKey, config.secretKey),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount,
      paymentMethod: "CREDIT_CARD",
      installments: input.installments,
      payerName: input.payerName,
      payerDocument: digitsOnly(input.payerDocument),
      description: input.description,
      transactionId: input.transactionId,
      card: {
        number: cardDigits,
        holderName: input.card.holderName.trim(),
        expirationMonth: expMonth,
        expirationYear: expYear,
        cvv: digitsOnly(input.card.cvv),
      },
    }),
    signal: AbortSignal.timeout(20000),
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  const nested =
    data.data && typeof data.data === "object"
      ? (data.data as Record<string, unknown>)
      : data;

  if (!response.ok) {
    const msg =
      (typeof data.message === "string" && data.message) ||
      (typeof data.error === "string" && data.error) ||
      `Falha ao processar cartão (HTTP ${response.status}).`;
    return {
      approved: false,
      transactionId: input.transactionId,
      cardLast4: last4,
      cardBrand: brand,
      demoMode: false,
      errorMessage: msg,
    };
  }

  const rawStatus = String(
    nested.transactionState || nested.status || data.status || "APPROVED"
  ).toUpperCase();
  const approved = isPaidStatusString(rawStatus);

  return {
    approved,
    transactionId:
      (typeof nested.transactionId === "string" && nested.transactionId) ||
      input.transactionId,
    cardLast4: last4,
    cardBrand: brand,
    demoMode: false,
    errorMessage: approved
      ? undefined
      : (typeof nested.message === "string" && nested.message) ||
        "Pagamento no cartão não autorizado.",
  };
}

export function isPaidStatusString(status: string): boolean {
  const s = (status || "").toUpperCase();
  return [
    "PAID",
    "COMPLETED",
    "COMPLETO",
    "APPROVED",
    "APROVADO",
    "CONFIRMED",
    "CONFIRMADO",
    "PAGO",
    "SUCCEEDED",
    "SETTLED",
  ].includes(s);
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyWebhookRequest(rawBody: string, request: Request): boolean {
  const { webhookSecret } = getConfig();
  if (!webhookSecret) return false;

  // 1. Check HMAC-SHA256 signature header
  const sigHeader =
    request.headers.get("x-misticpay-signature") ||
    request.headers.get("x-signature") ||
    "";
  if (sigHeader) {
    const expectedHmac = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");
    if (safeEqual(sigHeader.trim().toLowerCase(), expectedHmac.toLowerCase())) {
      return true;
    }
    if (safeEqual(sigHeader.trim(), webhookSecret)) {
      return true;
    }
  }

  // 2. Check direct secret header
  const headerSecret = request.headers.get("x-webhook-secret") || "";
  if (headerSecret && safeEqual(headerSecret.trim(), webhookSecret)) {
    return true;
  }

  // 3. Check ?secret= query parameter (used with projectWebhook URL)
  try {
    const url = new URL(request.url);
    const querySecret = url.searchParams.get("secret") || "";
    if (querySecret && safeEqual(querySecret.trim(), webhookSecret)) {
      return true;
    }
  } catch {
    // ignore URL parse error
  }

  return false;
}
