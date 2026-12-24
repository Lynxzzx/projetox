import type { Order, OrderItem } from "@prisma/client";
import { resolveTrackingCode } from "./customer-auth";
import {
  buildFullAddressString,
  buildGoogleMapsLink,
  buildWhatsAppLink,
  digitsOnly,
  formatBRL,
  formatOrderNumber,
  formatSPDateTime,
} from "./format";

export type OrderWithItems = Order & { items: OrderItem[] };

interface ParsedAddon {
  id: string;
  label: string;
  priceCents: number;
}

function parseAddons(addonsJson: string | null): ParsedAddon[] {
  if (!addonsJson) return [];
  try {
    const parsed = JSON.parse(addonsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function formatOrderAlertMessage(order: OrderWithItems): string {
  const orderNumber = formatOrderNumber(order.orderSeq);
  const dateTime = formatSPDateTime(order.paidAt ?? order.createdAt);
  const fullAddress = buildFullAddressString(order);
  const mapsLink = buildGoogleMapsLink(fullAddress);
  const customerWa = buildWhatsAppLink(order.customerWhatsapp);
  const paymentLabel =
    order.paymentMethod === "PIX"
      ? "Pix (MisticPay)"
      : `Cartão de Crédito${order.cardBrand ? ` ${order.cardBrand}` : ""}${order.cardLast4 ? ` •••• ${order.cardLast4}` : ""}`;

  const itemLines = order.items.map((item) => {
    const title = item.flavorVariant
      ? `${item.quantity}x ${item.productName} (${item.flavorVariant})`
      : `${item.quantity}x ${item.productName}`;

    const details: string[] = [];
    if (item.energyDrink) details.push(item.energyDrink);
    if (item.iceFlavor) details.push(item.iceFlavor);
    const addons = parseAddons(item.addonsJson);
    if (addons.length > 0) {
      details.push(...addons.map((a) => `+${a.label}`));
    }
    if (item.notes) {
      details.push(`Obs: ${item.notes}`);
    }

    const detailSuffix = details.length > 0 ? ` [${details.join(" | ")}]` : "";
    return `• ${title}${detailSuffix} — ${formatBRL(item.totalPriceCents)}`;
  });

  const lines = [
    `🚨 *NOVO PEDIDO PAGO — VELUXA BEBIDAS* 🚨`,
    `📦 *Pedido:* ${orderNumber}`,
    `🔎 *Rastreio:* ${resolveTrackingCode(order)}`,
    `🕒 *Horário (SP):* ${dateTime}`,
    ``,
    `🍹 *ITENS PARA PREPARO:*`,
    ...itemLines,
    ``,
    `👤 *CLIENTE:* ${order.customerName}`,
    `📱 *WhatsApp:* ${order.customerWhatsapp} (${customerWa})`,
    `📍 *ENDEREÇO:* ${fullAddress}`,
    order.reference ? `🏷️ *Referência:* ${order.reference}` : null,
    `🗺️ *Google Maps:* ${mapsLink}`,
    ``,
    `💰 *Total Pago:* ${formatBRL(order.totalCents)} (Frete Grátis)`,
    `💳 *Pagamento:* ${paymentLabel}`,
    `⚡ *Previsão:* 20 a 40 min`,
  ].filter((line): line is string => line !== null);

  return lines.join("\n");
}

interface ChannelResult {
  channel: string;
  ok: boolean;
  detail?: string;
}

async function sendEvolutionWhatsApp(message: string): Promise<ChannelResult> {
  const url = (process.env.EVOLUTION_API_URL || "").replace(/\/+$/, "");
  const key = process.env.EVOLUTION_API_KEY || "";
  const instance = process.env.EVOLUTION_INSTANCE || "";
  const phone = digitsOnly(process.env.WHATSAPP_ADMIN_PHONE || "");

  if (!url || !key || !instance || !phone) {
    return { channel: "whatsapp:evolution", ok: false, detail: "variáveis ausentes" };
  }

  const res = await fetch(`${url}/message/sendText/${instance}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
    },
    body: JSON.stringify({
      number: phone,
      text: message,
    }),
    signal: AbortSignal.timeout(10000),
  });

  return {
    channel: "whatsapp:evolution",
    ok: res.ok,
    detail: `HTTP ${res.status}`,
  };
}

async function sendZapiWhatsApp(message: string): Promise<ChannelResult> {
  const instanceId = process.env.ZAPI_INSTANCE_ID || "";
  const token = process.env.ZAPI_TOKEN || "";
  const clientToken = process.env.ZAPI_CLIENT_TOKEN || "";
  const phone = digitsOnly(process.env.WHATSAPP_ADMIN_PHONE || "");

  if (!instanceId || !token || !phone) {
    return { channel: "whatsapp:zapi", ok: false, detail: "variáveis ausentes" };
  }

  const res = await fetch(
    `https://api.z-api.io/instances/${instanceId}/token/${token}/send-text`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(clientToken ? { "Client-Token": clientToken } : {}),
      },
      body: JSON.stringify({
        phone,
        message,
      }),
      signal: AbortSignal.timeout(10000),
    }
  );

  return {
    channel: "whatsapp:zapi",
    ok: res.ok,
    detail: `HTTP ${res.status}`,
  };
}

async function sendTelegram(message: string): Promise<ChannelResult> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || "";
  const chatId = process.env.TELEGRAM_CHAT_ID || "";
  if (!botToken || !chatId) {
    return { channel: "telegram", ok: false, detail: "variáveis ausentes" };
  }

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message.replace(/\*/g, ""),
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(10000),
  });

  return { channel: "telegram", ok: res.ok, detail: `HTTP ${res.status}` };
}

async function sendDiscord(message: string): Promise<ChannelResult> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL || "";
  if (!webhookUrl) {
    return { channel: "discord", ok: false, detail: "url ausente" };
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: message.slice(0, 1990) }),
    signal: AbortSignal.timeout(10000),
  });

  return { channel: "discord", ok: res.ok, detail: `HTTP ${res.status}` };
}

async function sendGenericWebhook(
  order: OrderWithItems,
  message: string
): Promise<ChannelResult> {
  const webhookUrl = process.env.GENERIC_WEBHOOK_URL || "";
  if (!webhookUrl) {
    return { channel: "webhook:generic", ok: false, detail: "url ausente" };
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "order.paid",
      orderNumber: formatOrderNumber(order.orderSeq),
      publicId: order.publicId,
      totalCents: order.totalCents,
      paymentMethod: order.paymentMethod,
      message,
      order,
    }),
    signal: AbortSignal.timeout(10000),
  });

  return { channel: "webhook:generic", ok: res.ok, detail: `HTTP ${res.status}` };
}

export async function notifyNewPaidOrder(order: OrderWithItems): Promise<{
  summary: string;
  results: ChannelResult[];
}> {
  const message = formatOrderAlertMessage(order);
  console.info(`\n[NOTIFICAÇÃO PÓS-VENDA]\n${message}\n`);

  const tasks: Promise<ChannelResult>[] = [];
  const waProvider = (process.env.WHATSAPP_PROVIDER || "").toLowerCase().trim();

  if (waProvider === "evolution") {
    tasks.push(sendEvolutionWhatsApp(message));
  } else if (waProvider === "zapi") {
    tasks.push(sendZapiWhatsApp(message));
  }

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    tasks.push(sendTelegram(message));
  }
  if (process.env.DISCORD_WEBHOOK_URL) {
    tasks.push(sendDiscord(message));
  }
  if (process.env.GENERIC_WEBHOOK_URL) {
    tasks.push(sendGenericWebhook(order, message));
  }

  if (tasks.length === 0) {
    return {
      summary: "console:ok (configure WhatsApp/Telegram/Discord no .env para envio externo)",
      results: [{ channel: "console", ok: true }],
    };
  }

  const settled = await Promise.allSettled(tasks);
  const results: ChannelResult[] = settled.map((item) => {
    if (item.status === "fulfilled") return item.value;
    return {
      channel: "unknown",
      ok: false,
      detail: item.reason instanceof Error ? item.reason.message : "erro de rede",
    };
  });

  const summary = results
    .map((r) => `${r.channel}:${r.ok ? "ok" : `erro(${r.detail ?? ""})`}`)
    .join(", ");

  return { summary, results };
}
