import { isMarketingConsentGranted } from "./consent";

export const META_ATTRIBUTION_STORAGE_KEY = "veluxa_meta_attribution_v1";
const ATTRIBUTION_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

export interface MetaAttributionData {
  fbp?: string;
  fbc?: string;
  fbclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  eventSourceUrl?: string;
  capturedAt?: number;
}

export interface CheckoutAttributionPayload extends MetaAttributionData {
  marketingConsent: boolean;
}

function cleanParam(value: string | null | undefined, maxLen = 160): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : undefined;
}

export function readCookieValue(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const cookies = document.cookie ? document.cookie.split(";") : [];
  for (const part of cookies) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
      const value = decodeURIComponent(rest.join("=")).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

export function buildFbcFromFbclid(
  fbclid: string,
  timestampMs = Date.now()
): string {
  return `fb.1.${timestampMs}.${fbclid.trim()}`;
}

function readStoredAttribution(): MetaAttributionData {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(META_ATTRIBUTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as MetaAttributionData;
    if (
      typeof parsed.capturedAt === "number" &&
      Date.now() - parsed.capturedAt > ATTRIBUTION_MAX_AGE_MS
    ) {
      window.localStorage.removeItem(META_ATTRIBUTION_STORAGE_KEY);
      return {};
    }
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function clearAttributionData(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(META_ATTRIBUTION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function captureAttributionFromWindow(): MetaAttributionData | null {
  if (typeof window === "undefined" || !isMarketingConsentGranted()) {
    return null;
  }

  const prev = readStoredAttribution();
  const params = new URLSearchParams(window.location.search);

  const urlFbclid = cleanParam(params.get("fbclid"), 200);
  const urlUtmSource = cleanParam(params.get("utm_source"));
  const urlUtmMedium = cleanParam(params.get("utm_medium"));
  const urlUtmCampaign = cleanParam(params.get("utm_campaign"));
  const urlUtmContent = cleanParam(params.get("utm_content"));
  const urlUtmTerm = cleanParam(params.get("utm_term"));

  const cookieFbp = cleanParam(readCookieValue("_fbp"), 256);
  let cookieFbc = cleanParam(readCookieValue("_fbc"), 256);

  if (urlFbclid && (!cookieFbc || !cookieFbc.endsWith(`.${urlFbclid}`))) {
    const derivedFbc = buildFbcFromFbclid(urlFbclid);
    cookieFbc = derivedFbc;
    try {
      const secureFlag =
        window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `_fbc=${encodeURIComponent(
        derivedFbc
      )}; path=/; max-age=7776000; SameSite=Lax${secureFlag}`;
    } catch {
      // ignore cookie errors
    }
  }

  const merged: MetaAttributionData = {
    fbp: cookieFbp || prev.fbp,
    fbc: cookieFbc || prev.fbc,
    fbclid: urlFbclid || prev.fbclid,
    utmSource: urlUtmSource || prev.utmSource,
    utmMedium: urlUtmMedium || prev.utmMedium,
    utmCampaign: urlUtmCampaign || prev.utmCampaign,
    utmContent: urlUtmContent || prev.utmContent,
    utmTerm: urlUtmTerm || prev.utmTerm,
    eventSourceUrl: cleanParam(window.location.href, 512) || prev.eventSourceUrl,
    capturedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(
      META_ATTRIBUTION_STORAGE_KEY,
      JSON.stringify(merged)
    );
  } catch {
    // ignore storage errors
  }

  return merged;
}

export function getCheckoutAttributionPayload(): CheckoutAttributionPayload {
  if (typeof window === "undefined" || !isMarketingConsentGranted()) {
    return { marketingConsent: false };
  }

  const stored = captureAttributionFromWindow() ?? readStoredAttribution();
  const cookieFbp = cleanParam(readCookieValue("_fbp"), 256);
  const cookieFbc = cleanParam(readCookieValue("_fbc"), 256);

  return {
    marketingConsent: true,
    fbp: cookieFbp || stored.fbp,
    fbc: cookieFbc || stored.fbc,
    fbclid: stored.fbclid,
    utmSource: stored.utmSource,
    utmMedium: stored.utmMedium,
    utmCampaign: stored.utmCampaign,
    utmContent: stored.utmContent,
    utmTerm: stored.utmTerm,
    eventSourceUrl: cleanParam(window.location.href, 512) || stored.eventSourceUrl,
  };
}
