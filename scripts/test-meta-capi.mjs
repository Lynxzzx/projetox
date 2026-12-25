import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const TEST_EVENT_CODE_REGEX = /^TEST[A-Z0-9_-]{3,40}$/i;

const argCode = process.argv
  .slice(2)
  .find((arg) => arg.startsWith("--test-code="))
  ?.slice("--test-code=".length);

const testEventCode = (argCode || process.env.META_TEST_EVENT_CODE || "").trim();

if (!TEST_EVENT_CODE_REGEX.test(testEventCode)) {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error:
          "testEventCode obrigatório no formato TEST... (use --test-code=TESTxxxx ou $env:META_TEST_EVENT_CODE). Nenhum evento foi enviado à Meta.",
      },
      null,
      2
    )
  );
  process.exit(1);
}

if (!(process.env.META_CAPI_ACCESS_TOKEN || "").trim()) {
  console.error(
    JSON.stringify(
      {
        ok: false,
        error:
          "META_CAPI_ACCESS_TOKEN ausente neste terminal. Defina $env:META_CAPI_ACCESS_TOKEN antes de executar. Nenhum evento foi enviado à Meta.",
      },
      null,
      2
    )
  );
  process.exit(1);
}

const root = process.cwd();
const outDir = path.join(root, ".tmp-capi-test");
const require = createRequire(import.meta.url);

fs.rmSync(outDir, { recursive: true, force: true });

try {
  execFileSync(
    process.execPath,
    [
      path.join(root, "node_modules", "typescript", "bin", "tsc"),
      "--outDir",
      outDir,
      "--module",
      "commonjs",
      "--moduleResolution",
      "node",
      "--target",
      "ES2022",
      "--esModuleInterop",
      "--skipLibCheck",
      "--strict",
      path.join(root, "src", "lib", "meta-capi.ts"),
    ],
    { stdio: "inherit" }
  );

  const metaCapi = require(path.join(outDir, "meta-capi.js"));
  const pixelId = (
    process.env.META_PIXEL_ID ||
    process.env.NEXT_PUBLIC_META_PIXEL_ID ||
    "2183109878979009"
  ).trim();
  const graphApiVersion = (process.env.META_GRAPH_API_VERSION || "v22.0")
    .trim()
    .replace(/^\/+|\/+$/g, "");

  const syntheticOrder = {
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

  const result = await metaCapi.sendMetaPurchaseEvent(syntheticOrder, {
    env: { testEventCode },
  });

  console.log(
    JSON.stringify(
      {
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
      },
      null,
      2
    )
  );

  if (!result.ok) {
    process.exitCode = 1;
  }
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
