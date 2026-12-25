import crypto from "crypto";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  sendMetaPurchaseEvent,
  type MetaCapiOrderInput,
} from "@/lib/meta-capi";

const TEST_EVENT_CODE_REGEX = /^TEST[A-Z0-9_-]{3,40}$/i;

function isCronAuthorized(request: Request): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const authHeader = request.headers.get("authorization") || "";
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) return false;
  const provided = authHeader.slice(prefix.length).trim();
  if (!provided) return false;
  const bufA = Buffer.from(provided);
  const bufB = Buffer.from(cronSecret);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function isAuthorized(request: Request): Promise<boolean> {
  if (isCronAuthorized(request)) return true;
  return isAdminAuthenticated();
}

export async function POST(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: { testEventCode?: string } = {};
  try {
    const raw = await request.text();
    if (raw) {
      body = JSON.parse(raw) as { testEventCode?: string };
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "JSON inválido na requisição." },
      { status: 400 }
    );
  }

  const testEventCode = (
    body.testEventCode ||
    process.env.META_TEST_EVENT_CODE ||
    ""
  ).trim();

  // Hard safety gate: never send a synthetic event without a valid Meta test_event_code
  if (!TEST_EVENT_CODE_REGEX.test(testEventCode)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "testEventCode obrigatório no formato TEST... Nenhum evento foi enviado à Meta.",
      },
      { status: 400 }
    );
  }

  const pixelId = (
    process.env.META_PIXEL_ID ||
    process.env.NEXT_PUBLIC_META_PIXEL_ID ||
    "2183109878979009"
  ).trim();
  const graphApiVersion = (process.env.META_GRAPH_API_VERSION || "v22.0")
    .trim()
    .replace(/^\/+|\/+$/g, "");
  const tokenConfigured = Boolean(
    (process.env.META_CAPI_ACCESS_TOKEN || "").trim()
  );

  // Strictly in-memory synthetic order — never reads/writes MongoDB or calls MisticPay
  const syntheticOrder: MetaCapiOrderInput = {
    id: "synthetic_test_only",
    publicId: `test_capi_${crypto.randomUUID().slice(0, 8)}`,
    userId: "synthetic_test_user",
    user: { email: "teste.capi@veluxa.com.br" },
    customerName: "Teste Validacao Capi",
    customerWhatsapp: "11999990000",
    cep: "01310100",
    city: "São Paulo",
    state: "SP",
    totalCents: 100,
    paymentStatus: "PAID",
    paidAt: new Date(),
    marketingConsent: true,
    metaEventSourceUrl: "https://veluxa.com.br/checkout",
    items: [
      {
        productId: "combo-red-label-1l",
        productName: "Combo Red Label 1L",
        quantity: 1,
        unitPriceCents: 100,
        totalPriceCents: 100,
      },
    ],
  };

  const result = await sendMetaPurchaseEvent(syntheticOrder, {
    env: { testEventCode },
  });

  const payload = {
    ok: result.ok,
    testMode: true,
    testEventCode,
    pixelId,
    graphApiVersion,
    eventId: result.eventId,
    httpStatus: result.httpStatus ?? null,
    eventsReceived: result.eventsReceived ?? null,
    fbtraceId: result.fbtraceId ?? null,
    errorCode: result.errorCode ?? null,
    sanitizedError: result.sanitizedError ?? null,
    tokenConfigured,
  };

  if (result.ok) {
    return NextResponse.json(payload, { status: 200 });
  }

  const responseStatus =
    result.httpStatus === 401 || result.httpStatus === 400 ? 400 : 502;
  return NextResponse.json(payload, { status: responseStatus });
}
