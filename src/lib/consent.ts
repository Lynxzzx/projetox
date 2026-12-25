export const MARKETING_CONSENT_STORAGE_KEY = "veluxa_privacy_consent_v1";
export const MARKETING_CONSENT_COOKIE = "veluxa_marketing_consent";
export const CONSENT_CHANGED_EVENT = "veluxa:consent-changed";
export const OPEN_PRIVACY_MODAL_EVENT = "veluxa:open-privacy-preferences";

export type MarketingConsentState = "pending" | "granted" | "denied";

function readConsentCookie(): MarketingConsentState {
  if (typeof document === "undefined") return "pending";
  const parts = document.cookie ? document.cookie.split(";") : [];
  for (const raw of parts) {
    const [k, ...rest] = raw.trim().split("=");
    if (k === MARKETING_CONSENT_COOKIE) {
      const value = decodeURIComponent(rest.join("=")).trim().toLowerCase();
      if (value === "granted" || value === "denied") {
        return value;
      }
    }
  }
  return "pending";
}

export function getMarketingConsent(): MarketingConsentState {
  if (typeof window === "undefined") return "pending";
  try {
    const stored = window.localStorage.getItem(MARKETING_CONSENT_STORAGE_KEY);
    if (stored === "granted" || stored === "denied") {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return readConsentCookie();
}

export function isMarketingConsentGranted(): boolean {
  return getMarketingConsent() === "granted";
}

export function setMarketingConsent(choice: "granted" | "denied"): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(MARKETING_CONSENT_STORAGE_KEY, choice);
  } catch {
    // ignore storage errors
  }

  try {
    const secureFlag =
      window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${MARKETING_CONSENT_COOKIE}=${encodeURIComponent(
      choice
    )}; path=/; max-age=15552000; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore cookie errors
  }

  window.dispatchEvent(
    new CustomEvent(CONSENT_CHANGED_EVENT, {
      detail: { consent: choice },
    })
  );
}

export function openPrivacyPreferences(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_PRIVACY_MODAL_EVENT));
}
