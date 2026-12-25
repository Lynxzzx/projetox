"use client";

import { useState, useSyncExternalStore } from "react";
import { CheckCircle2, ShieldOff } from "lucide-react";
import {
  CONSENT_CHANGED_EVENT,
  getMarketingConsent,
  setMarketingConsent,
  type MarketingConsentState,
} from "@/lib/consent";

function subscribeConsent(callback: () => void): () => void {
  window.addEventListener(CONSENT_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CONSENT_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function PrivacyPreferenceCard() {
  const consent = useSyncExternalStore<MarketingConsentState>(
    subscribeConsent,
    getMarketingConsent,
    () => "pending"
  );
  const [savedFeedback, setSavedFeedback] = useState(false);

  const update = (choice: "granted" | "denied") => {
    setMarketingConsent(choice);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  return (
    <div className="rounded-2xl border border-[#2A2A33] bg-[#141418] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-white">
            Sua preferência atual de cookies de marketing
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Altere quando quiser. Sua compra e pagamento funcionam normalmente em qualquer
            opção.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            consent === "granted"
              ? "bg-[#22C55E]/15 text-[#4ADE80]"
              : consent === "denied"
                ? "bg-red-500/15 text-red-300"
                : "bg-zinc-700/40 text-zinc-300"
          }`}
        >
          {consent === "granted" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <ShieldOff className="h-3.5 w-3.5" />
          )}
          {consent === "granted"
            ? "Marketing permitido"
            : consent === "denied"
              ? "Marketing recusado"
              : "Aguardando escolha"}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={() => update("granted")}
          className="h-10 flex-1 rounded-xl bg-[#22C55E] px-4 text-xs font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white"
        >
          Permitir cookies de marketing
        </button>
        <button
          type="button"
          onClick={() => update("denied")}
          className="h-10 flex-1 rounded-xl border border-[#2E2E38] bg-[#1A1A20] px-4 text-xs font-semibold text-zinc-200 transition hover:border-zinc-500 hover:text-white"
        >
          Recusar cookies de marketing
        </button>
      </div>

      {savedFeedback && (
        <p className="mt-3 text-xs font-medium text-[#4ADE80]">
          Preferência salva com sucesso.
        </p>
      )}
    </div>
  );
}
