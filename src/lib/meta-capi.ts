import crypto from "crypto";

if (typeof window !== "undefined") {
  throw new Error("meta-capi must only be imported on the server.");
}

export interface MetaCapiOrderItemInput {
  productId: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
}

export interface MetaCapiOrderInput {
  id: string;
  publicId: string;
  userId?: string | null;
  user?: { email?: string | null } | null;
  customerName: string;
  customerWhatsapp: string;
  cep: string;
  city: string;
  state: string;
  totalCents: number;
  paymentStatus: string;
  paidAt?: Date | null;
  updatedAt?: Date | null;
  marketingConsent?: boolean | null;
  metaFbp?: string | null;
  metaFbc?: string | null;
  metaEventSourceUrl?: string | null;
  metaClientIp?: string | null;
  metaClientUserAgent?: string | null;
  items: MetaCapiOrderItemInput[];
}

export interface MetaCapiEventPayload {
  data: Array<{
    event_name: "Purchase";
    event_time: number;
    event_id: string;
    action_source: "website";
    event_source_url: string;
    user_data: Record<string, string | string[]>;
    custom_data: {
      currency: "BRL";
      value: number;
      content_type: "product";
      content_ids: string[];
      contents: Array<{ id: string; quantity: number; item_price: number }>;
      num_items: number;
      order_id: string;
    };
  }>;
  test_event_code?: string;
}

export interface MetaCapiSendResult {
  ok: boolean;
  retryable: boolean;
  eventId: string;
  httpStatus?: number;
  eventsReceived?: number;
  fbtraceId?: string;
  errorCode?: string;
  sanitizedError?: string;
}

export interface MetaCapiSendDeps {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  env?: {
    accessToken?: string;
    pixelId?: string;
    graphApiVersion?: string;
    testEventCode?: string;
    appUrl?: string;
  };
}

const DEFAULT_PIXEL_ID = "2183109878979009";
const DEFAULT_GRAPH_API_VERSION = "v22.0";
const DEFAULT_APP_URL = "https://veluxa.com.br";
const DEFAULT_TIMEOUT_MS = 8000;

export function buildPurchaseEventId(orderPublicId: string): string {
  return `purchase_${orderPublicId}`;
}

export function normalizeForHash(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function normalizePhoneBR(whatsapp: string): string | null {
  const digits = whatsapp.replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

function resolveProductionBaseUrl(configuredUrl?: string): string {
  const raw = (configuredUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "").trim();
  if (
    !raw ||
    raw.includes("localhost") ||
    raw.includes("127.0.0.1")
  ) {
    return DEFAULT_APP_URL;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return DEFAULT_APP_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_APP_URL;
  }
}

export function buildMetaPurchasePayload(
  order: MetaCapiOrderInput,
  options?: { appUrl?: string; testEventCode?: string }
): MetaCapiEventPayload {
  const eventId = buildPurchaseEventId(order.publicId);
  const eventTimeDate = order.paidAt ?? order.updatedAt ?? new Date();
  const eventTime = Math.floor(eventTimeDate.getTime() / 1000);
  const baseUrl = resolveProductionBaseUrl(options?.appUrl);
  const eventSourceUrl =
    order.metaEventSourceUrl && /^https?:\/\//i.test(order.metaEventSourceUrl)
      ? order.metaEventSourceUrl
      : `${baseUrl}/pedido/${order.publicId}`;

  const userData: Record<string, string | string[]> = {};

  // Hashed PII fields (only when genuinely available and normalized per Meta spec)
  const email = order.user?.email?.trim().toLowerCase();
  if (email && email.includes("@")) {
    userData.em = [sha256Hex(email)];
  }

  const normalizedPhone = normalizePhoneBR(order.customerWhatsapp || "");
  if (normalizedPhone) {
    userData.ph = [sha256Hex(normalizedPhone)];
  }

  const nameParts = normalizeForHash(order.customerName || "")
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (nameParts.length >= 1) {
    userData.fn = [sha256Hex(nameParts[0])];
  }
  if (nameParts.length >= 2) {
    userData.ln = [sha256Hex(nameParts[nameParts.length - 1])];
  }

  const cityNormalized = normalizeForHash(order.city || "").replace(/[^a-z]/g, "");
  if (cityNormalized) {
    userData.ct = [sha256Hex(cityNormalized)];
  }

  const stateNormalized = normalizeForHash(order.state || "").replace(/[^a-z]/g, "");
  if (stateNormalized.length === 2) {
    userData.st = [sha256Hex(stateNormalized)];
  }

  const cepDigits = (order.cep || "").replace(/\D/g, "");
  if (cepDigits.length === 8) {
    userData.zp = [sha256Hex(cepDigits)];
  }

  userData.country = [sha256Hex("br")];
  userData.external_id = [sha256Hex(order.userId || order.publicId)];

  // Unhashed identifiers strictly from buyer checkout request (never invented, never webhook IP/UA)
  if (order.metaFbp && order.metaFbp.startsWith("fb.")) {
    userData.fbp = order.metaFbp;
  }
  if (order.metaFbc && order.metaFbc.startsWith("fb.")) {
    userData.fbc = order.metaFbc;
  }
  if (order.metaClientIp) {
    userData.client_ip_address = order.metaClientIp;
  }
  if (order.metaClientUserAgent) {
    userData.client_user_agent = order.metaClientUserAgent;
  }

  const contents = order.items.map((item) => ({
    id: item.productId,
    quantity: item.quantity,
    item_price: Number((item.unitPriceCents / 100).toFixed(2)),
  }));
  const contentIds = order.items.map((item) => item.productId);
  const numItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const value = Number((order.totalCents / 100).toFixed(2));

  const payload: MetaCapiEventPayload = {
    data: [
      {
        event_name: "Purchase",
        event_time: eventTime,
        event_id: eventId,
        action_source: "website",
        event_source_url: eventSourceUrl,
        user_data: userData,
        custom_data: {
          currency: "BRL",
          value,
          content_type: "product",
          content_ids: contentIds,
          contents,
          num_items: numItems,
          order_id: order.publicId,
        },
      },
    ],
  };

  const testCode = (
    options?.testEventCode ??
    process.env.META_TEST_EVENT_CODE ??
    ""
  ).trim();
  if (testCode) {
    payload.test_event_code = testCode;
  }

  return payload;
}

export async function sendMetaPurchaseEvent(
  order: MetaCapiOrderInput,
  deps?: MetaCapiSendDeps
): Promise<MetaCapiSendResult> {
  const eventId = buildPurchaseEventId(order.publicId);
  const accessToken = (
    deps?.env?.accessToken ??
    process.env.META_CAPI_ACCESS_TOKEN ??
    ""
  ).trim();
  const pixelId = (
    deps?.env?.pixelId ??
    process.env.META_PIXEL_ID ??
    process.env.NEXT_PUBLIC_META_PIXEL_ID ??
    DEFAULT_PIXEL_ID
  ).trim();
  const graphApiVersion = (
    deps?.env?.graphApiVersion ??
    process.env.META_GRAPH_API_VERSION ??
    DEFAULT_GRAPH_API_VERSION
  )
    .trim()
    .replace(/^\/+|\/+$/g, "");
  const testEventCode = deps?.env?.testEventCode;
  const appUrl = deps?.env?.appUrl;
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const timeoutMs = deps?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (!accessToken) {
    console.warn("[meta-capi] skipped_missing_token", {
      eventId,
      orderPublicId: order.publicId,
    });
    return {
      ok: false,
      retryable: true,
      eventId,
      errorCode: "MISSING_TOKEN",
      sanitizedError: "META_CAPI_ACCESS_TOKEN not configured",
    };
  }

  const endpoint = `https://graph.facebook.com/${encodeURIComponent(
    graphApiVersion
  )}/${encodeURIComponent(pixelId)}/events`;
  const payload = buildMetaPurchasePayload(order, { appUrl, testEventCode });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const httpStatus = response.status;
    let body: Record<string, unknown> = {};
    try {
      body = (await response.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const fbtraceId =
      typeof body.fbtrace_id === "string" ? body.fbtrace_id : undefined;
    const eventsReceived =
      typeof body.events_received === "number" ? body.events_received : undefined;

    if (response.ok && typeof eventsReceived === "number" && eventsReceived >= 1) {
      console.info("[meta-capi] purchase_accepted", {
        eventId,
        orderPublicId: order.publicId,
        httpStatus,
        eventsReceived,
        fbtraceId,
        graphApiVersion,
      });
      return {
        ok: true,
        retryable: false,
        eventId,
        httpStatus,
        eventsReceived,
        fbtraceId,
      };
    }

    const errorObj =
      body.error && typeof body.error === "object"
        ? (body.error as Record<string, unknown>)
        : undefined;
    const errorCode =
      errorObj?.code !== undefined
        ? String(errorObj.code)
        : response.ok
          ? "INVALID_EVENTS_RECEIVED"
          : `HTTP_${httpStatus}`;
    const errorTrace =
      typeof errorObj?.fbtrace_id === "string" ? errorObj.fbtrace_id : fbtraceId;
    const retryable =
      response.ok ||
      httpStatus === 408 ||
      httpStatus === 429 ||
      httpStatus >= 500;
    const sanitizedError = `Meta CAPI rejected (${errorCode}, HTTP ${httpStatus})`;

    console.error("[meta-capi] purchase_failed", {
      eventId,
      orderPublicId: order.publicId,
      httpStatus,
      errorCode,
      retryable,
      fbtraceId: errorTrace,
    });

    return {
      ok: false,
      retryable,
      eventId,
      httpStatus,
      eventsReceived,
      fbtraceId: errorTrace,
      errorCode,
      sanitizedError,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
    const errorCode = isAbort ? "TIMEOUT" : "NETWORK_ERROR";
    const sanitizedError = isAbort
      ? `Meta CAPI timeout after ${timeoutMs}ms`
      : "Meta CAPI network failure";

    console.error("[meta-capi] purchase_exception", {
      eventId,
      orderPublicId: order.publicId,
      errorCode,
      retryable: true,
    });

    return {
      ok: false,
      retryable: true,
      eventId,
      errorCode,
      sanitizedError,
    };
  } finally {
    clearTimeout(timer);
  }
}
