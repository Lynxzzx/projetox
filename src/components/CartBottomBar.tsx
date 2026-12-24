"use client";

import { ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatBRL } from "@/lib/format";

export function CartBottomBar() {
  const { itemCount, subtotalCents, openDrawer } = useCart();

  if (itemCount === 0) return null;

  return (
    <button
      type="button"
      onClick={openDrawer}
      aria-label="Ver sacola"
      className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-40 flex items-center justify-between gap-5 rounded-xl bg-[#22C55E] px-4 py-3 text-[#0B0B0E] shadow-xl shadow-black/50 transition hover:bg-[#16A34A] hover:text-white active:scale-[0.98] md:right-6 md:bottom-6 md:left-auto md:min-w-[260px]"
    >
      <div className="flex items-center gap-3">
        <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-black/15">
          <ShoppingBag className="h-4 w-4" />
          <span className="price-num absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#0B0B0E] px-1 text-[10px] font-bold text-white">
            {itemCount}
          </span>
        </div>
        <div className="text-left leading-tight">
          <p className="text-xs font-bold">Ver sacola</p>
          <p className="text-[11px] font-medium opacity-85">
            {itemCount === 1 ? "1 item" : `${itemCount} itens`} • Frete grátis
          </p>
        </div>
      </div>

      <span className="price-num text-[15px] font-bold">
        {formatBRL(subtotalCents)}
      </span>
    </button>
  );
}
