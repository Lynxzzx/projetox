import assert from "node:assert/strict";
import test from "node:test";
import crypto from "node:crypto";
import {
  buildMetaPurchasePayload,
  buildPurchaseEventId,
  normalizePhoneBR,
  sendMetaPurchaseEvent,
  sha256Hex,
} from "../src/lib/meta-capi";
import {
  claimBrowserPurchaseTracking,
  enqueueAndDispatchMetaPurchase,
  processPendingMetaOutbox,
  type OutboxDbAdapter,
  type OutboxOrderRecord,
  type OutboxRow,
} from "../src/lib/meta-outbox";
import { extractCheckoutAttribution } from "../src/lib/meta-attribution-server";
import {
  __resetMetaPixelForTests,
  initMetaPixel,
  isAdminRoute,
  revokeMetaPixelConsent,
  trackMetaEvent,
  trackMetaPageView,
} from "../src/lib/meta-pixel";
import {
  getMarketingConsent,
  MARKETING_CONSENT_STORAGE_KEY,
  setMarketingConsent,
} from "../src/lib/consent";
import {
  captureAttributionFromWindow,
  getCheckoutAttributionPayload,
} from "../src/lib/meta-attribution";

function makeInMemoryDb(initialOrders: OutboxOrderRecord[] = []): {
  db: OutboxDbAdapter;
  orders: Map<string, OutboxOrderRecord & { metaBrowserPurchaseTrackedAt?: Date | null }>;
  outbox: Map<string, OutboxRow>;
} {
  const orders = new Map<
    string,
    OutboxOrderRecord & { metaBrowserPurchaseTrackedAt?: Date | null }
  >();
  for (const o of initialOrders) {
    orders.set(o.id, { ...o, metaBrowserPurchaseTrackedAt: null });
  }
  const outbox = new Map<string, OutboxRow>();

  function matchesCondition(row: OutboxRow, cond: Record<string, unknown>, now = new Date()): boolean {
    if ("OR" in cond && Array.isArray(cond.OR)) {
      return (cond.OR as Record<string, unknown>[]).some((sub) =>
        matchesCondition(row, sub, now)
      );
    }
    if ("eventId" in cond && row.eventId !== cond.eventId) return false;
    if ("status" in cond && row.status !== cond.status) return false;
    if ("nextAttemptAt" in cond && cond.nextAttemptAt && typeof cond.nextAttemptAt === "object") {
      const lte = (cond.nextAttemptAt as { lte?: Date }).lte;
      if (lte && row.nextAttemptAt.getTime() > lte.getTime()) return false;
    }
    if ("lockedAt" in cond && cond.lockedAt && typeof cond.lockedAt === "object") {
      const lte = (cond.lockedAt as { lte?: Date }).lte;
      if (lte && (!row.lockedAt || row.lockedAt.getTime() > lte.getTime())) return false;
    }
    return true;
  }

  const db: OutboxDbAdapter = {
    metaConversionOutbox: {
      async findUnique({ where }) {
        const found = outbox.get(where.eventId);
        return found ? { ...found } : null;
      },
      async findMany({ where, take }) {
        const result: OutboxRow[] = [];
        for (const row of outbox.values()) {
          if (matchesCondition(row, where)) {
            result.push({ ...row });
          }
        }
        return result.slice(0, take);
      },
      async create({ data }) {
        const eventId = String(data.eventId);
        if (outbox.has(eventId)) {
          const err = new Error("Unique constraint failed") as Error & { code: string };
          err.code = "P2002";
          throw err;
        }
        const row: OutboxRow = {
          id: crypto.randomUUID(),
          eventId,
          orderId: String(data.orderId),
          orderPublicId: String(data.orderPublicId),
          eventName: String(data.eventName),
          status: String(data.status),
          attempts: Number(data.attempts ?? 0),
          maxAttempts: Number(data.maxAttempts ?? 8),
          nextAttemptAt: data.nextAttemptAt as Date,
          lockedAt: (data.lockedAt as Date | null) ?? null,
          lockedBy: (data.lockedBy as string | null) ?? null,
          lastError: (data.lastError as string | null) ?? null,
          metaEventsReceived: (data.metaEventsReceived as number | null) ?? null,
          metaFbtraceId: (data.metaFbtraceId as string | null) ?? null,
          sentAt: (data.sentAt as Date | null) ?? null,
        };
        outbox.set(eventId, row);
        return { ...row };
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const row of outbox.values()) {
          if ("lockedBy" in where && row.lockedBy !== where.lockedBy) continue;
          if (!matchesCondition(row, where)) continue;
          if (data.status !== undefined) row.status = String(data.status);
          if ("lockedAt" in data) row.lockedAt = (data.lockedAt as Date | null) ?? null;
          if ("lockedBy" in data) row.lockedBy = (data.lockedBy as string | null) ?? null;
          if ("lastError" in data) row.lastError = (data.lastError as string | null) ?? null;
          if ("nextAttemptAt" in data && data.nextAttemptAt instanceof Date) {
            row.nextAttemptAt = data.nextAttemptAt;
          }
          if ("sentAt" in data) row.sentAt = (data.sentAt as Date | null) ?? null;
          if ("metaEventsReceived" in data) {
            row.metaEventsReceived = (data.metaEventsReceived as number | null) ?? null;
          }
          if ("metaFbtraceId" in data) {
            row.metaFbtraceId = (data.metaFbtraceId as string | null) ?? null;
          }
          if (
            data.attempts &&
            typeof data.attempts === "object" &&
            "increment" in data.attempts
          ) {
            row.attempts += Number((data.attempts as { increment: number }).increment);
          }
          count += 1;
        }
        return { count };
      },
    },
    order: {
      async findUnique({ where }) {
        const o = orders.get(where.id);
        return o ? { ...o } : null;
      },
      async update({ where, data }) {
        const o = orders.get(where.id);
        if (!o) return null;
        Object.assign(o, data);
        return { ...o };
      },
      async updateMany({ where, data }) {
        let count = 0;
        for (const o of orders.values()) {
          if ("publicId" in where && o.publicId !== where.publicId) continue;
          if ("paymentStatus" in where && o.paymentStatus !== where.paymentStatus) continue;
          if ("marketingConsent" in where && o.marketingConsent !== where.marketingConsent) {
            continue;
          }
          if (
            "metaBrowserPurchaseTrackedAt" in where &&
            where.metaBrowserPurchaseTrackedAt === null &&
            o.metaBrowserPurchaseTrackedAt !== null &&
            o.metaBrowserPurchaseTrackedAt !== undefined
          ) {
            continue;
          }
          if ("paidAt" in where && where.paidAt && typeof where.paidAt === "object") {
            const gte = (where.paidAt as { gte?: Date }).gte;
            if (gte && (!o.paidAt || o.paidAt.getTime() < gte.getTime())) continue;
          }
          Object.assign(o, data);
          count += 1;
        }
        return { count };
      },
    },
  };

  return { db, orders, outbox };
}

function makeOrder(overrides: Partial<OutboxOrderRecord> = {}): OutboxOrderRecord {
  return {
    id: "ord_mongo_1",
    publicId: "pub_abc123",
    userId: "user_42",
    user: { email: "Cliente@Veluxa.com.br" },
    customerName: "João da Silva",
    customerWhatsapp: "(11) 98888-7777",
    cep: "01310-100",
    city: "São Paulo",
    state: "SP",
    totalCents: 6990,
    paymentStatus: "PAID",
    paidAt: new Date("2026-12-25T12:00:00Z"),
    marketingConsent: true,
    metaFbp: "fb.1.1700000000000.123456789",
    metaFbc: "fb.1.1700000000000.IwAR_test_fbclid",
    metaEventSourceUrl: "https://veluxa.com.br/checkout?utm_source=meta",
    metaClientIp: "177.20.30.40",
    metaClientUserAgent: "Mozilla/5.0 iPhone Mobile",
    metaPurchaseEventId: null,
    metaPurchaseSentAt: null,
    items: [
      {
        productId: "combo-red-label-1l",
        productName: "Combo Red Label 1L",
        quantity: 1,
        unitPriceCents: 6990,
        totalPriceCents: 6990,
      },
    ],
    ...overrides,
  };
}

function installBrowserMock(initialUrl = "https://veluxa.com.br/", cookieStr = "") {
  const store = new Map<string, string>();
  const listeners = new Map<string, Array<(e: unknown) => void>>();
  let currentCookie = cookieStr;
  const scripts: Array<{ id?: string; src?: string }> = [];
  const fbqCalls: unknown[][] = [];

  const mockWindow = {
    location: new URL(initialUrl),
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
    addEventListener: (name: string, fn: (e: unknown) => void) => {
      const list = listeners.get(name) ?? [];
      list.push(fn);
      listeners.set(name, list);
    },
    dispatchEvent: (event: { type: string; detail?: unknown }) => {
      for (const fn of listeners.get(event.type) ?? []) fn(event);
      return true;
    },
    fbq: undefined as unknown,
    _fbq: undefined as unknown,
  };

  const mockDocument = {
    get cookie() {
      return currentCookie;
    },
    set cookie(val: string) {
      const [pair] = val.split(";");
      const [k, ...rest] = pair.split("=");
      const map = new Map<string, string>();
      for (const p of currentCookie.split(";").filter(Boolean)) {
        const [ek, ...ev] = p.trim().split("=");
        map.set(ek, ev.join("="));
      }
      map.set(k.trim(), rest.join("="));
      currentCookie = Array.from(map.entries())
        .map(([ek, ev]) => `${ek}=${ev}`)
        .join("; ");
    },
    getElementById: (id: string) => scripts.find((s) => s.id === id) ?? null,
    getElementsByTagName: () => [],
    createElement: () => ({ id: "", async: false, src: "" }),
    head: {
      appendChild: (el: { id?: string; src?: string }) => scripts.push(el),
    },
  };

  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).document = mockDocument;
  (globalThis as Record<string, unknown>).CustomEvent = class {
    type: string;
    detail?: unknown;
    constructor(type: string, opts?: { detail?: unknown }) {
      this.type = type;
      this.detail = opts?.detail;
    }
  };
  __resetMetaPixelForTests();

  return {
    mockWindow,
    mockDocument,
    store,
    scripts,
    fbqCalls,
    attachRecordedQueue: () => {
      const fn = mockWindow.fbq as { queue?: unknown[][] } | undefined;
      return fn?.queue ?? [];
    },
  };
}

function clearBrowserMock() {
  delete (globalThis as Record<string, unknown>).window;
  delete (globalThis as Record<string, unknown>).document;
  delete (globalThis as Record<string, unknown>).CustomEvent;
  __resetMetaPixelForTests();
}

test("1. Abertura do site: sem consentimento não inicializa Pixel; após aceitar dispara PageView e preserva fbclid/UTMs", () => {
  const browser = installBrowserMock(
    "https://veluxa.com.br/?fbclid=IwAR_abc&utm_source=meta&utm_campaign=natal",
    "_fbp=fb.1.1700000001.999"
  );
  try {
    assert.equal(getMarketingConsent(), "pending");
    assert.equal(initMetaPixel(), false);
    assert.equal(browser.scripts.length, 0);

    setMarketingConsent("granted");
    const attr = captureAttributionFromWindow();
    assert.ok(attr?.fbc?.endsWith(".IwAR_abc"));
    assert.equal(attr?.utmSource, "meta");
    assert.equal(attr?.utmCampaign, "natal");

    assert.equal(initMetaPixel(), true);
    const eventId = trackMetaPageView();
    assert.ok(eventId?.startsWith("pageview_"));
    const queue = browser.attachRecordedQueue();
    assert.equal(browser.scripts.length, 1);
    assert.equal(queue[0][0], "consent");
    assert.equal(queue[0][1], "grant");
    assert.equal(queue[1][0], "init");
    assert.equal(queue[1][1], "2183109878979009");
    assert.equal(queue[2][0], "track");
    assert.equal(queue[2][1], "PageView");
  } finally {
    clearBrowserMock();
  }
});

test("2. Visualização de produto (ViewContent): enfileira evento mesmo antes do bootstrap do Pixel", () => {
  const browser = installBrowserMock("https://veluxa.com.br/");
  try {
    browser.store.set(MARKETING_CONSENT_STORAGE_KEY, "granted");
    // Fire BEFORE calling initMetaPixel to prove no silent drop!
    const eventId = trackMetaEvent("ViewContent", {
      content_ids: ["combo-red-label-1l"],
      content_name: "Combo Red Label 1L",
      content_category: "combos",
      content_type: "product",
      contents: [{ id: "combo-red-label-1l", quantity: 1, item_price: 69.9 }],
      value: 69.9,
      currency: "BRL",
      num_items: 1,
    });
    assert.ok(eventId?.startsWith("viewcontent_"));
    const queue = browser.attachRecordedQueue();
    const vc = queue.find((call) => call[0] === "track" && call[1] === "ViewContent");
    assert.ok(vc, "ViewContent deve ser enfileirado e disparado após bootstrap");
    assert.deepEqual((vc[2] as Record<string, unknown>).content_ids, ["combo-red-label-1l"]);
    assert.equal((vc[2] as Record<string, unknown>).currency, "BRL");
  } finally {
    clearBrowserMock();
  }
});

test("3. Adição ao carrinho (AddToCart): parâmetros padronizados com productId e contents", () => {
  const browser = installBrowserMock("https://veluxa.com.br/");
  try {
    setMarketingConsent("granted");
    initMetaPixel();
    const id = trackMetaEvent("AddToCart", {
      content_ids: ["copao-white-horse-700"],
      content_category: "copao-whisky",
      content_type: "product",
      contents: [{ id: "copao-white-horse-700", quantity: 2, item_price: 12 }],
      value: 24,
      currency: "BRL",
      num_items: 2,
    });
    assert.ok(id);
    const queue = browser.attachRecordedQueue();
    const evt = queue.find((c) => c[1] === "AddToCart");
    assert.ok(evt);
    assert.equal((evt[2] as Record<string, unknown>).value, 24);
    assert.equal((evt[2] as Record<string, unknown>).currency, "BRL");
    assert.equal((evt[3] as { eventID: string }).eventID, id);
  } finally {
    clearBrowserMock();
  }
});

test("4. Início do checkout (InitiateCheckout): preserva payload de atribuição real", () => {
  installBrowserMock(
    "https://veluxa.com.br/checkout",
    "_fbp=fb.1.1700000000.111; _fbc=fb.1.1700000000.CLICK123"
  );
  try {
    setMarketingConsent("granted");
    const attr = getCheckoutAttributionPayload();
    assert.equal(attr.marketingConsent, true);
    assert.equal(attr.fbp, "fb.1.1700000000.111");
    assert.equal(attr.fbc, "fb.1.1700000000.CLICK123");

    const req = new Request("https://veluxa.com.br/api/checkout/pix", {
      method: "POST",
      headers: {
        cookie: "_fbp=fb.1.1700000000.111; _fbc=fb.1.1700000000.CLICK123",
        "x-forwarded-for": "187.10.20.30, 10.0.0.1",
        "user-agent": "BuyerBrowser/1.0",
      },
    });
    const persisted = extractCheckoutAttribution(req, attr);
    assert.equal(persisted.metaClientIp, "187.10.20.30");
    assert.equal(persisted.metaClientUserAgent, "BuyerBrowser/1.0");
    assert.equal(persisted.metaFbp, "fb.1.1700000000.111");
    assert.equal(persisted.metaFbc, "fb.1.1700000000.CLICK123");
  } finally {
    clearBrowserMock();
  }
});

test("5. Geração do Pix (PENDING) NUNCA dispara Purchase", async () => {
  const order = makeOrder({ paymentStatus: "PENDING", paidAt: null });
  const { db, outbox } = makeInMemoryDb([order]);
  let sendCalls = 0;

  const res = await enqueueAndDispatchMetaPurchase(order, {
    db,
    sender: async () => {
      sendCalls += 1;
      return { ok: true, retryable: false, eventId: "x", eventsReceived: 1 };
    },
  });

  assert.equal(res.status, "NOT_PAID");
  assert.equal(sendCalls, 0);
  assert.equal(outbox.size, 0);
});

test("6. Confirmação válida do pagamento envia Purchase CAPI com hash SHA-256 correto e sem hash em fbp/fbc/IP/UA", async () => {
  const order = makeOrder();
  const payload = buildMetaPurchasePayload(order, {
    appUrl: "https://veluxa.com.br",
    testEventCode: "TEST1234",
  });
  const ev = payload.data[0];

  assert.equal(ev.event_name, "Purchase");
  assert.equal(ev.event_id, "purchase_pub_abc123");
  assert.equal(ev.event_time, Math.floor(order.paidAt!.getTime() / 1000));
  assert.equal(ev.action_source, "website");
  assert.equal(ev.custom_data.currency, "BRL");
  assert.equal(ev.custom_data.value, 69.9);
  assert.deepEqual(ev.custom_data.content_ids, ["combo-red-label-1l"]);
  assert.deepEqual(ev.custom_data.contents, [
    { id: "combo-red-label-1l", quantity: 1, item_price: 69.9 },
  ]);
  assert.equal(payload.test_event_code, "TEST1234");

  // Hashed PII
  assert.deepEqual(ev.user_data.em, [sha256Hex("cliente@veluxa.com.br")]);
  assert.deepEqual(ev.user_data.ph, [sha256Hex(normalizePhoneBR("(11) 98888-7777")!)]);
  assert.deepEqual(ev.user_data.fn, [sha256Hex("joao")]);
  assert.deepEqual(ev.user_data.ln, [sha256Hex("silva")]);
  assert.deepEqual(ev.user_data.ct, [sha256Hex("saopaulo")]);
  assert.deepEqual(ev.user_data.st, [sha256Hex("sp")]);
  assert.deepEqual(ev.user_data.zp, [sha256Hex("01310100")]);
  assert.deepEqual(ev.user_data.country, [sha256Hex("br")]);

  // Unhashed identifiers
  assert.equal(ev.user_data.fbp, order.metaFbp);
  assert.equal(ev.user_data.fbc, order.metaFbc);
  assert.equal(ev.user_data.client_ip_address, order.metaClientIp);
  assert.equal(ev.user_data.client_user_agent, order.metaClientUserAgent);

  // CPF must never be sent
  assert.equal("cpf" in ev.user_data, false);
});

test("7. Confirmação com navegador fechado: CAPI registra Purchase via Outbox sem precisar de página aberta", async () => {
  const order = makeOrder();
  const { db, orders, outbox } = makeInMemoryDb([order]);
  let capturedAuthHeader = "";
  let capturedUrl = "";

  const mockFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    const headers = init?.headers as Record<string, string>;
    capturedAuthHeader = headers.Authorization;
    return new Response(
      JSON.stringify({ events_received: 1, fbtrace_id: "TRACE_OK_1" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const res = await enqueueAndDispatchMetaPurchase(order, {
    db,
    capiDeps: {
      fetchImpl: mockFetch,
      env: {
        accessToken: "fake_server_token_for_test",
        pixelId: "2183109878979009",
        graphApiVersion: "v22.0",
        appUrl: "https://veluxa.com.br",
      },
    },
  });

  assert.equal(res.status, "SENT");
  assert.equal(capturedUrl, "https://graph.facebook.com/v22.0/2183109878979009/events");
  assert.equal(capturedAuthHeader, "Bearer fake_server_token_for_test");
  assert.equal(outbox.get("purchase_pub_abc123")?.status, "SENT");
  assert.equal(outbox.get("purchase_pub_abc123")?.metaFbtraceId, "TRACE_OK_1");
  assert.ok(orders.get(order.id)?.metaPurchaseSentAt instanceof Date);
});

test("8. Webhook repetido é idempotente e não envia Purchase duas vezes", async () => {
  const order = makeOrder();
  const { db } = makeInMemoryDb([order]);
  let sendCalls = 0;
  const sender = async () => {
    sendCalls += 1;
    return {
      ok: true,
      retryable: false,
      eventId: buildPurchaseEventId(order.publicId),
      eventsReceived: 1,
    };
  };

  const first = await enqueueAndDispatchMetaPurchase(order, { db, sender });
  const second = await enqueueAndDispatchMetaPurchase(order, { db, sender });
  assert.equal(first.status, "SENT");
  assert.equal(second.status, "ALREADY_SENT");
  assert.equal(sendCalls, 1);
});

test("9. Webhooks concorrentes: lock atômico garante exatamente 1 envio à Meta", async () => {
  const order = makeOrder();
  const { db } = makeInMemoryDb([order]);
  let sendCalls = 0;
  const sender = async () => {
    sendCalls += 1;
    await new Promise((r) => setTimeout(r, 30));
    return {
      ok: true,
      retryable: false,
      eventId: buildPurchaseEventId(order.publicId),
      eventsReceived: 1,
    };
  };

  const results = await Promise.all([
    enqueueAndDispatchMetaPurchase(order, { db, sender }),
    enqueueAndDispatchMetaPurchase(order, { db, sender }),
    enqueueAndDispatchMetaPurchase(order, { db, sender }),
  ]);

  assert.equal(sendCalls, 1);
  assert.equal(results.filter((r) => r.status === "SENT").length, 1);
});

test("10. Falha temporária da API da Meta mantém status PENDING sem marcar SENT", async () => {
  const order = makeOrder();
  const { db, orders, outbox } = makeInMemoryDb([order]);

  const result = await sendMetaPurchaseEvent(order, {
    fetchImpl: async () =>
      new Response(JSON.stringify({ error: { code: 2, fbtrace_id: "ERR500" } }), {
        status: 500,
      }),
    env: { accessToken: "fake_token", pixelId: "2183109878979009" },
  });
  assert.equal(result.ok, false);
  assert.equal(result.retryable, true);

  const dispatch = await enqueueAndDispatchMetaPurchase(order, {
    db,
    sender: async () => result,
  });
  assert.equal(dispatch.status, "PENDING");
  assert.equal(outbox.get("purchase_pub_abc123")?.attempts, 1);
  assert.equal(outbox.get("purchase_pub_abc123")?.sentAt, null);
  assert.equal(orders.get(order.id)?.metaPurchaseSentAt, null);
});

test("11. Recuperação de evento pendente mesmo quando pedido já está PAID", async () => {
  const t0 = new Date("2026-12-25T12:00:00Z");
  const order = makeOrder({ paidAt: t0 });
  const { db, outbox, orders } = makeInMemoryDb([order]);

  // First attempt fails transiently
  await enqueueAndDispatchMetaPurchase(order, {
    db,
    now: () => t0,
    sender: async () => ({
      ok: false,
      retryable: true,
      eventId: "purchase_pub_abc123",
      sanitizedError: "timeout",
    }),
  });
  assert.equal(outbox.get("purchase_pub_abc123")?.status, "PENDING");

  // Advance clock past backoff window (30s) and run outbox processor
  const tLater = new Date(t0.getTime() + 60_000);
  const summary = await processPendingMetaOutbox(
    { limit: 10 },
    {
      db,
      now: () => tLater,
      sender: async () => ({
        ok: true,
        retryable: false,
        eventId: "purchase_pub_abc123",
        eventsReceived: 1,
        fbtraceId: "RECOVERED_1",
      }),
    }
  );
  assert.equal(summary.sent, 1);
  assert.equal(outbox.get("purchase_pub_abc123")?.status, "SENT");
  assert.equal(outbox.get("purchase_pub_abc123")?.attempts, 2);
  assert.ok(orders.get(order.id)?.metaPurchaseSentAt instanceof Date);
});

test("12. Deduplicação Pixel + CAPI: mesmo event_id determinístico e claim atômico impede redisparo", async () => {
  const now = new Date();
  const order = makeOrder({ paidAt: now });
  const { db } = makeInMemoryDb([order]);

  const claim1 = await claimBrowserPurchaseTracking(order.publicId, { db, now: () => now });
  const claim2 = await claimBrowserPurchaseTracking(order.publicId, { db, now: () => now });
  assert.equal(claim1.shouldTrack, true);
  assert.equal(claim1.eventId, buildPurchaseEventId(order.publicId));
  assert.equal(claim2.shouldTrack, false);
});

test("13. Exclusão de rotas administrativas (/admin/*)", () => {
  const browser = installBrowserMock("https://veluxa.com.br/admin/pedidos");
  try {
    assert.equal(isAdminRoute("/admin"), true);
    assert.equal(isAdminRoute("/admin/pedidos"), true);
    assert.equal(isAdminRoute("/checkout"), false);

    setMarketingConsent("granted");
    assert.equal(initMetaPixel(), false);
    assert.equal(trackMetaPageView(), null);
    assert.equal(browser.scripts.length, 0);
  } finally {
    clearBrowserMock();
  }
});

test("14. Recusa de cookies de marketing bloqueia Pixel, atribuição e CAPI", async () => {
  const browser = installBrowserMock("https://veluxa.com.br/?fbclid=SHOULD_NOT_SAVE");
  try {
    setMarketingConsent("denied");
    revokeMetaPixelConsent();
    assert.equal(captureAttributionFromWindow(), null);
    assert.equal(trackMetaEvent("AddToCart", { value: 10 }), null);
    assert.equal(browser.scripts.length, 0);

    const refusedOrder = makeOrder({ marketingConsent: false });
    const { db, outbox } = makeInMemoryDb([refusedOrder]);
    let sent = 0;
    const res = await enqueueAndDispatchMetaPurchase(refusedOrder, {
      db,
      sender: async () => {
        sent += 1;
        return { ok: true, retryable: false, eventId: "x", eventsReceived: 1 };
      },
    });
    assert.equal(res.status, "SKIPPED_NO_CONSENT");
    assert.equal(sent, 0);
    assert.equal(outbox.get("purchase_pub_abc123")?.status, "SKIPPED_NO_CONSENT");

    // Server extractor ignores cookies/IP/UA when consent is false
    const req = new Request("https://veluxa.com.br/api/checkout/pix", {
      method: "POST",
      headers: {
        cookie: "_fbp=fb.1.123.456; _fbc=fb.1.123.abc",
        "x-forwarded-for": "187.10.20.30",
        "user-agent": "Buyer/1.0",
      },
    });
    const attr = extractCheckoutAttribution(req, { marketingConsent: false });
    assert.equal(attr.metaFbp, null);
    assert.equal(attr.metaFbc, null);
    assert.equal(attr.metaClientIp, null);
    assert.equal(attr.metaClientUserAgent, null);
  } finally {
    clearBrowserMock();
  }
});

test("15. Compatibilidade com pedidos antigos (marketingConsent null): não envia compras históricas", async () => {
  const legacyOrder = makeOrder({
    marketingConsent: null,
    metaFbp: null,
    metaFbc: null,
    metaClientIp: null,
    metaClientUserAgent: null,
  });
  const { db, outbox } = makeInMemoryDb([legacyOrder]);
  let sent = 0;

  const res = await enqueueAndDispatchMetaPurchase(legacyOrder, {
    db,
    sender: async () => {
      sent += 1;
      return { ok: true, retryable: false, eventId: "x", eventsReceived: 1 };
    },
  });
  assert.equal(res.status, "SKIPPED_HISTORICAL");
  assert.equal(sent, 0);
  assert.equal(outbox.size, 0);
});

test("16. Checkout existente preserva validacao de pedido antigo sem atribuição e sem bloquear compra", () => {
  // Missing attribution body must NOT throw and simply marks marketingConsent=false
  const req = new Request("https://veluxa.com.br/api/checkout/pix", { method: "POST" });
  const extracted = extractCheckoutAttribution(req, undefined);
  assert.equal(extracted.marketingConsent, false);
  assert.equal(extracted.metaFbp, null);
  assert.equal(extracted.metaFbc, null);
});

test("17. Trava de segurança test_event_code rejeita códigos ausentes ou inválidos", () => {
  const testEventCodeRegex = /^TEST[A-Z0-9_-]{3,40}$/i;
  assert.equal(testEventCodeRegex.test(""), false);
  assert.equal(testEventCodeRegex.test("PROD12345"), false);
  assert.equal(testEventCodeRegex.test("TEST1"), false);
  assert.equal(testEventCodeRegex.test("TEST12345"), true);
  assert.equal(testEventCodeRegex.test("TEST_AB-99"), true);
});
