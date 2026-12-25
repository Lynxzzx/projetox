export interface CheckoutAttributionInput {
  marketingConsent?: boolean;
  fbp?: string;
  fbc?: string;
  fbclid?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  eventSourceUrl?: string;
}

export interface PersistedOrderAttribution {
  marketingConsent: boolean;
  metaFbp: string | null;
  metaFbc: string | null;
  metaFbclid: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  metaEventSourceUrl: string | null;
  metaClientIp: string | null;
  metaClientUserAgent: string | null;
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) {
      try {
        const value = decodeURIComponent(rest.join("=")).trim();
        return value.length > 0 ? value : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function cleanString(value: string | null | undefined, maxLen = 160): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, maxLen) : null;
}

function cleanMetaCookieId(value: string | null | undefined): string | null {
  const cleaned = cleanString(value, 256);
  if (!cleaned || !cleaned.startsWith("fb.")) {
    return null;
  }
  return cleaned;
}

function cleanHttpUrl(value: string | null | undefined): string | null {
  const cleaned = cleanString(value, 512);
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString().slice(0, 512);
  } catch {
    return null;
  }
}

export function extractClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && first.length <= 64) {
      return first;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }
  return null;
}

/**
 * Extracts real buyer attribution data strictly from the checkout request.
 * Never invents identifiers and stores zero marketing fields when consent is not granted.
 */
export function extractCheckoutAttribution(
  request: Request,
  rawBodyAttribution?: Partial<CheckoutAttributionInput> | null
): PersistedOrderAttribution {
  const consentGranted = rawBodyAttribution?.marketingConsent === true;

  if (!consentGranted) {
    return {
      marketingConsent: false,
      metaFbp: null,
      metaFbc: null,
      metaFbclid: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmTerm: null,
      metaEventSourceUrl: null,
      metaClientIp: null,
      metaClientUserAgent: null,
    };
  }

  const cookieHeader = request.headers.get("cookie");
  const fbp =
    cleanMetaCookieId(parseCookieHeader(cookieHeader, "_fbp")) ??
    cleanMetaCookieId(rawBodyAttribution?.fbp);
  const fbc =
    cleanMetaCookieId(parseCookieHeader(cookieHeader, "_fbc")) ??
    cleanMetaCookieId(rawBodyAttribution?.fbc);

  return {
    marketingConsent: true,
    metaFbp: fbp,
    metaFbc: fbc,
    metaFbclid: cleanString(rawBodyAttribution?.fbclid, 200),
    utmSource: cleanString(rawBodyAttribution?.utmSource),
    utmMedium: cleanString(rawBodyAttribution?.utmMedium),
    utmCampaign: cleanString(rawBodyAttribution?.utmCampaign),
    utmContent: cleanString(rawBodyAttribution?.utmContent),
    utmTerm: cleanString(rawBodyAttribution?.utmTerm),
    metaEventSourceUrl:
      cleanHttpUrl(rawBodyAttribution?.eventSourceUrl) ??
      cleanHttpUrl(request.headers.get("referer")),
    metaClientIp: extractClientIp(request),
    metaClientUserAgent: cleanString(request.headers.get("user-agent"), 512),
  };
}
