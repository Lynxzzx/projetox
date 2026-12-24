"use client";

import { CheckCircle2, X } from "lucide-react";
import { useCart } from "@/context/CartContext";

export function CartToast() {
  const { toast, dismissToast, openDrawer } = useCart();

  if (!toast) return null;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="animate-toast-in fixed top-4 left-1/2 z-[60] flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border border-[#2A2A33] bg-[#141418] p-3 shadow-2xl"
    >
      <CheckCircle2 className="h-5 w-5 shrink-0 text-[#22C55E]" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-white">{toast.title}</p>
        <p className="truncate text-[11px] text-zinc-400">{toast.subtitle}</p>
      </div>

      <button
        type="button"
        onClick={() => {
          dismissToast();
          openDrawer();
        }}
        className="shrink-0 rounded-lg bg-[#22C55E] px-2.5 py-1.5 text-[11px] font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white"
      >
        Ver sacola
      </button>

      <button
        type="button"
        onClick={dismissToast}
        aria-label="Fechar aviso"
        className="text-zinc-500 transition hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
