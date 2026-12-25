"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  CONSENT_CHANGED_EVENT,
  getMarketingConsent,
  type MarketingConsentState,
} from "@/lib/consent";
import { captureAttributionFromWindow } from "@/lib/meta-attribution";
import {
  initMetaPixel,
  isAdminRoute,
  revokeMetaPixelConsent,
  trackMetaPageView,
} from "@/lib/meta-pixel";

function MetaPixelRouteTracker() {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (isAdminRoute(pathname)) {
      return;
    }

    if (getMarketingConsent() !== "granted") {
      return;
    }

    captureAttributionFromWindow();
    initMetaPixel();

    if (lastTrackedPathRef.current !== pathname) {
      lastTrackedPathRef.current = pathname;
      trackMetaPageView();
    }
  }, [pathname]);

  useEffect(() => {
    const onConsentChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ consent?: MarketingConsentState }>)
        .detail;
      const next = detail?.consent ?? getMarketingConsent();

      if (isAdminRoute(pathname)) {
        return;
      }

      if (next === "granted") {
        captureAttributionFromWindow();
        initMetaPixel();
        if (lastTrackedPathRef.current !== pathname) {
          lastTrackedPathRef.current = pathname;
          trackMetaPageView();
        }
      } else if (next === "denied") {
        revokeMetaPixelConsent();
        lastTrackedPathRef.current = null;
      }
    };

    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
    return () => {
      window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
    };
  }, [pathname]);

  return null;
}

export function MetaPixel() {
  return (
    <Suspense fallback={null}>
      <MetaPixelRouteTracker />
    </Suspense>
  );
}
