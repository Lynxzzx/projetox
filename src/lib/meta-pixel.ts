import { isMarketingConsentGranted } from "./consent";
import { clearAttributionData } from "./meta-attribution";

export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "2183109878979009";

export interface MetaContentItem {
  id: string;
  quantity: number;
  item_price: number;
}

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      push?: (...args: unknown[]) => void;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: Window["fbq"];
  }
}

interface QueuedMetaEvent {
  eventName: string;
  params: Record<string, unknown>;
  eventID: string;
}

const MAX_QUEUE_SIZE = 50;
let pendingQueue: QueuedMetaEvent[] = [];
let isPixelBootstrapped = false;

export function isAdminRoute(pathname?: string | null): boolean {
  const path =
    pathname ??
    (typeof window !== "undefined" ? window.location.pathname : "");
  return path === "/admin" || path.startsWith("/admin/");
}

export function generateMetaEventId(prefix = "evt"): string {
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, "").toLowerCase() || "evt";
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${safePrefix}_${crypto.randomUUID()}`;
  }
  return `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function buildPurchaseEventId(orderPublicId: string): string {
  return `purchase_${orderPublicId}`;
}

function flushPendingQueue(): void {
  if (
    typeof window === "undefined" ||
    typeof window.fbq !== "function" ||
    !isPixelBootstrapped
  ) {
    return;
  }

  while (pendingQueue.length > 0) {
    const next = pendingQueue.shift();
    if (!next) continue;
    window.fbq("track", next.eventName, next.params, { eventID: next.eventID });
  }
}

export function initMetaPixel(pixelId = META_PIXEL_ID): boolean {
  if (
    typeof window === "undefined" ||
    isAdminRoute() ||
    !isMarketingConsentGranted()
  ) {
    return false;
  }

  if (typeof window.fbq !== "function") {
    const fbqStub = function (...args: unknown[]) {
      if (fbqStub.callMethod) {
        fbqStub.callMethod(...args);
      } else {
        fbqStub.queue?.push(args);
      }
    } as NonNullable<Window["fbq"]>;
    fbqStub.push = fbqStub;
    fbqStub.loaded = true;
    fbqStub.version = "2.0";
    fbqStub.queue = [];
    window.fbq = fbqStub;
    if (!window._fbq) {
      window._fbq = fbqStub;
    }

    if (
      typeof document !== "undefined" &&
      !document.getElementById("meta-pixel-script")
    ) {
      const script = document.createElement("script");
      script.id = "meta-pixel-script";
      script.async = true;
      script.src = "https://connect.facebook.net/en_US/fbevents.js";
      const firstScript = document.getElementsByTagName("script")[0];
      if (firstScript?.parentNode) {
        firstScript.parentNode.insertBefore(script, firstScript);
      } else {
        document.head?.appendChild(script);
      }
    }
  }

  if (!isPixelBootstrapped) {
    window.fbq("consent", "grant");
    window.fbq("init", pixelId);
    isPixelBootstrapped = true;
  } else {
    window.fbq("consent", "grant");
  }

  flushPendingQueue();
  return true;
}

export function revokeMetaPixelConsent(): void {
  pendingQueue = [];
  clearAttributionData();
  if (typeof window !== "undefined" && typeof window.fbq === "function") {
    window.fbq("consent", "revoke");
  }
}

export function trackMetaEvent(
  eventName: string,
  params?: Record<string, unknown>,
  options?: { eventID?: string }
): string | null {
  if (
    typeof window === "undefined" ||
    isAdminRoute() ||
    !isMarketingConsentGranted()
  ) {
    return null;
  }

  const eventID =
    options?.eventID || generateMetaEventId(eventName.toLowerCase());
  const payload = params ?? {};

  if (typeof window.fbq === "function" && isPixelBootstrapped) {
    window.fbq("track", eventName, payload, { eventID });
    return eventID;
  }

  if (pendingQueue.length < MAX_QUEUE_SIZE) {
    pendingQueue.push({ eventName, params: payload, eventID });
  }
  initMetaPixel();
  return eventID;
}

export function trackMetaPageView(eventID?: string): string | null {
  return trackMetaEvent(
    "PageView",
    undefined,
    eventID ? { eventID } : undefined
  );
}

export function __resetMetaPixelForTests(): void {
  pendingQueue = [];
  isPixelBootstrapped = false;
}
