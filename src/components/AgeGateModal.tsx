"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert } from "lucide-react";

const AGE_KEY = "adega011_age_ok";

export function AgeGateModal() {
  const [visible, setVisible] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    try {
      const ok = window.localStorage.getItem(AGE_KEY);
      if (ok !== "true") {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleConfirm = () => {
    try {
      window.localStorage.setItem(AGE_KEY, "true");
    } catch {
      // ignore storage error
    }
    setVisible(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
    >
      <div className="animate-sheet-up w-full max-w-sm rounded-2xl border border-[#2A2A33] bg-[#141418] p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[#F5C518] text-[#0B0B0E]">
          <span className="font-display text-xl font-extrabold">+18</span>
        </div>

        <h2
          id="age-gate-title"
          className="font-display text-xl font-bold text-white"
        >
          Você tem 18 anos ou mais?
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          A venda de bebidas alcoólicas é proibida para menores de 18 anos. Confirme sua idade
          para acessar o cardápio da <strong className="text-zinc-200">Veluxa Bebidas</strong>.
        </p>

        {blocked ? (
          <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-left">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-red-200">
              <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-400" />
              <p>
                Acesso restrito a maiores de 18 anos conforme a Lei nº 8.069/90 (ECA). Caso
                tenha clicado por engano, volte e confirme sua idade.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBlocked(false)}
              className="mt-3 w-full rounded-lg border border-[#2A2A33] bg-[#1A1A20] py-2 text-xs font-semibold text-zinc-200 transition hover:bg-[#24242D]"
            >
              Voltar
            </button>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleConfirm}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white active:scale-[0.98]"
            >
              <CheckCircle2 className="h-4.5 w-4.5" />
              Sim, tenho 18 anos ou mais
            </button>
            <button
              type="button"
              onClick={() => setBlocked(true)}
              className="h-11 w-full rounded-xl border border-[#2A2A33] bg-[#1A1A20] text-sm font-medium text-zinc-300 transition hover:border-[#3F3F4A] hover:text-white"
            >
              Não, sou menor de idade
            </button>
          </div>
        )}

        <p className="mt-4 text-[11px] text-zinc-500">
          Se beber, não dirija.
        </p>
      </div>
    </div>
  );
}
