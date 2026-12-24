"use client";

import Link from "next/link";
import { ArrowRight, Bike, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { getProductById } from "@/data/catalog";
import { formatBRL } from "@/lib/format";
import { DrinkImage } from "./DrinkImage";

export function CartDrawer() {
  const {
    items,
    itemCount,
    subtotalCents,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  if (!isDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
      onClick={closeDrawer}
    >
      <div
        className="animate-slide-right flex h-full w-full max-w-md flex-col border-l border-[#23232A] bg-[#111115] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#23232A] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Sua sacola</h2>
            <p className="text-xs text-zinc-400">
              {itemCount === 0
                ? "Nenhum item adicionado"
                : `${itemCount} ${itemCount === 1 ? "item" : "itens"} • Entrega em 20–40 min`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-400 transition hover:bg-white/5 hover:text-red-400"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Fechar sacola"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2A2A33] bg-[#1A1A20] text-zinc-300 transition hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Free Shipping Bar */}
        {items.length > 0 && (
          <div className="border-b border-[#23232A] bg-[#15221A] px-5 py-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[#4ADE80]">
              <span className="flex items-center gap-1.5">
                <Bike className="h-4 w-4" />
                Frete grátis desbloqueado para São Paulo
              </span>
              <span className="price-num">R$ 0,00</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full rounded-full bg-[#22C55E]" />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#272730] bg-[#18181D] text-zinc-500">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="font-display text-base font-semibold text-white">
                Sua sacola está vazia
              </p>
              <p className="mt-1 max-w-xs text-xs text-zinc-400">
                Escolha um copão 700ml, combo de garrafa ou cerveja gelada para fazer seu pedido.
              </p>
              <button
                type="button"
                onClick={closeDrawer}
                className="mt-5 rounded-xl bg-[#F5C518] px-5 py-2.5 text-xs font-bold text-[#0B0B0E] transition hover:brightness-105"
              >
                Ver cardápio
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const details: string[] = [];
                if (item.variantLabel) details.push(item.variantLabel);
                if (item.energyLabel) details.push(item.energyLabel);
                if (item.iceLabel) details.push(item.iceLabel);
                if (item.addons.length > 0) {
                  details.push(...item.addons.map((a) => `+${a.label}`));
                }

                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-[#23232A] bg-[#18181D] p-3.5"
                  >
                    <div className="flex gap-3">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-white/[0.06] bg-[#1F1F27]">
                        <DrinkImage
                          src={getProductById(item.productId)?.image || item.image}
                          alt={item.productName}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-sm font-semibold leading-snug text-white">
                            {item.productName}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            aria-label={`Remover ${item.productName}`}
                            className="text-zinc-500 transition hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {details.length > 0 && (
                          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                            {details.join(" • ")}
                          </p>
                        )}
                        {item.notes && (
                          <p className="mt-1.5 rounded-md bg-[#F5C518]/10 px-2 py-1 text-xs font-medium text-[#F5C518]">
                            Obs: {item.notes}
                          </p>
                        )}

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="flex items-center rounded-lg border border-[#2A2A33] bg-[#111115]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              aria-label="Diminuir"
                              className="flex h-8 w-8 items-center justify-center text-zinc-300 transition hover:text-white"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="price-num w-6 text-center text-xs font-bold text-white">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              aria-label="Aumentar"
                              className="flex h-8 w-8 items-center justify-center text-zinc-300 transition hover:text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="price-num text-sm font-bold text-white">
                            {formatBRL(item.unitPriceCents * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#23232A] bg-[#141418] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-zinc-400">
                <span>Subtotal</span>
                <span className="price-num text-zinc-200">{formatBRL(subtotalCents)}</span>
              </div>
              <div className="flex items-center justify-between text-[#4ADE80]">
                <span>Entrega (São Paulo - Capital)</span>
                <span className="price-num font-semibold">Grátis</span>
              </div>
              <div className="flex justify-between border-t border-[#23232A] pt-2.5 text-base font-bold text-white">
                <span className="font-display">Total</span>
                <span className="price-num text-lg text-[#F5C518]">
                  {formatBRL(subtotalCents)}
                </span>
              </div>
            </div>

            <Link
              href="/checkout"
              onClick={closeDrawer}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white active:scale-[0.98]"
            >
              Finalizar pedido
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
