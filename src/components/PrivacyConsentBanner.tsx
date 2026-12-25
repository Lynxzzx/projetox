"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cookie, ShieldCheck, X } from "lucide-react";
import {
  CONSENT_CHANGED_EVENT,
  getMarketingConsent,
  OPEN_PRIVACY_MODAL_EVENT,
  setMarketingConsent,
  type MarketingConsentState,
} from "@/lib/consent";

function isAdminPath(pathname: string | null): boolean {
  return pathname === "/admin" || Boolean(pathname?.startsWith("/admin/"));
}

function subscribeConsent(callback: () => void): () => void {
  window.addEventListener(CONSENT_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CONSENT_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function useMarketingConsentSnapshot(): {
  hydrated: boolean;
  consent: MarketingConsentState;
} {
  const consent = useSyncExternalStore<MarketingConsentState | null>(
    subscribeConsent,
    getMarketingConsent,
    () => null
  );
  return {
    hydrated: consent !== null,
    consent: consent ?? "pending",
  };
}

function PrivacyConsentBannerInner() {
  const pathname = usePathname();
  const { hydrated, consent } = useMarketingConsentSnapshot();
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const onOpenModal = () => setModalOpen(true);
    window.addEventListener(OPEN_PRIVACY_MODAL_EVENT, onOpenModal);
    return () => {
      window.removeEventListener(OPEN_PRIVACY_MODAL_EVENT, onOpenModal);
    };
  }, []);

  if (!hydrated || isAdminPath(pathname)) {
    return null;
  }

  const handleChoice = (choice: "granted" | "denied") => {
    setMarketingConsent(choice);
    setModalOpen(false);
  };

  const showBanner = consent === "pending" && !modalOpen && pathname !== "/privacidade";

  return (
    <>
      {showBanner && (
        <div
          role="region"
          aria-label="Preferências de cookies"
          className="fixed right-3 bottom-3 left-3 z-40 mx-auto max-w-2xl rounded-2xl border border-[#2A2A33] bg-[#141418]/95 p-4 shadow-2xl backdrop-blur-md sm:right-6 sm:bottom-5 sm:left-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-300">
              <Cookie className="mt-0.5 h-4 w-4 shrink-0 text-[#F5C518]" />
              <p>
                Usamos cookies essenciais para o carrinho e login. Cookies de marketing (Meta
                Ads) só são ativados se você permitir — você pode recusar ou alterar depois na{" "}
                <Link
                  href="/privacidade"
                  className="font-semibold text-white underline underline-offset-2 hover:text-[#F5C518]"
                >
                  Política de Privacidade
                </Link>
                .
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => handleChoice("denied")}
                className="h-9 flex-1 rounded-xl border border-[#2E2E38] bg-[#1A1A20] px-3.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-500 hover:text-white sm:flex-none"
              >
                Recusar
              </button>
              <button
                type="button"
                onClick={() => handleChoice("granted")}
                className="h-9 flex-1 rounded-xl bg-[#22C55E] px-4 text-xs font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white sm:flex-none"
              >
                Aceitar marketing
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#2A2A33] bg-[#141418] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5C518]/15 text-[#F5C518]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="privacy-modal-title"
                    className="font-display text-base font-bold text-white"
                  >
                    Preferências de privacidade
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Controle de cookies conforme a LGPD
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2A2A33] text-zinc-400 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-[#23232A] bg-[#1A1A20] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Cookies essenciais</span>
                  <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold text-[#4ADE80]">
                    Sempre ativos
                  </span>
                </div>
                <p className="mt-1 text-zinc-400">
                  Necessários para sacola, sessão de conta, verificação +18 e conclusão do
                  pagamento.
                </p>
              </div>

              <div className="rounded-xl border border-[#23232A] bg-[#1A1A20] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">
                    Cookies de marketing (Meta Ads)
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      consent === "granted"
                        ? "bg-[#22C55E]/15 text-[#4ADE80]"
                        : consent === "denied"
                          ? "bg-red-500/15 text-red-300"
                          : "bg-zinc-700/40 text-zinc-300"
                    }`}
                  >
                    {consent === "granted"
                      ? "Permitidos"
                      : consent === "denied"
                        ? "Recusados"
                        : "Não definido"}
                  </span>
                </div>
                <p className="mt-1 text-zinc-400">
                  Ajudam a medir quais anúncios geraram compras reais e evitar anúncios
                  repetidos. Se recusados, nenhum evento de marketing é enviado ao Meta Pixel ou
                  à API de Conversões.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => handleChoice("denied")}
                className="h-10 flex-1 rounded-xl border border-[#2E2E38] bg-[#1A1A20] text-xs font-semibold text-zinc-200 transition hover:border-zinc-500 hover:text-white"
              >
                Recusar marketing
              </button>
              <button
                type="button"
                onClick={() => handleChoice("granted")}
                className="h-10 flex-1 rounded-xl bg-[#22C55E] text-xs font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white"
              >
                Aceitar marketing
              </button>
            </div>

            <div className="mt-3 text-center">
              <Link
                href="/privacidade"
                onClick={() => setModalOpen(false)}
                className="text-[11px] text-zinc-400 underline underline-offset-4 hover:text-white"
              >
                Ler Política de Privacidade completa
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function PrivacyConsentBanner() {
  return (
    <Suspense fallback={null}>
      <PrivacyConsentBannerInner />
    </Suspense>
  );
}
