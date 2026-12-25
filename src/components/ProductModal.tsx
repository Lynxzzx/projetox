"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import {
  ADDON_OPTIONS,
  getEnergyOptionsForProduct,
  ICE_FLAVOR_OPTIONS,
  type Product,
} from "@/data/catalog";
import { formatBRL } from "@/lib/format";
import { useCart } from "@/context/CartContext";
import { trackMetaEvent } from "@/lib/meta-pixel";
import { DrinkImage } from "./DrinkImage";

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductModal({ product, onClose }: ProductModalProps) {
  const { addItem } = useCart();

  const [variantId, setVariantId] = useState<string | null>(null);
  const [energyId, setEnergyId] = useState<string | null>(null);
  const [energySubFlavor, setEnergySubFlavor] = useState<string | null>(null);
  const [iceId, setIceId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const lastViewedProductIdRef = useRef<string | null>(null);

  const energyOptions = useMemo(
    () => (product ? getEnergyOptionsForProduct(product) : []),
    [product]
  );

  useEffect(() => {
    if (!product) {
      lastViewedProductIdRef.current = null;
      return;
    }
    setVariantId(product.variants?.[0]?.id ?? null);
    const firstEnergy = getEnergyOptionsForProduct(product)[0] ?? null;
    setEnergyId(firstEnergy?.id ?? null);
    setEnergySubFlavor(firstEnergy?.subFlavors?.[0] ?? null);
    setIceId(ICE_FLAVOR_OPTIONS[0]?.id ?? null);
    setAddonIds([]);
    setNotes("");
    setQuantity(1);

    if (lastViewedProductIdRef.current !== product.id) {
      lastViewedProductIdRef.current = product.id;
      const itemPrice = Number((product.basePriceCents / 100).toFixed(2));
      trackMetaEvent("ViewContent", {
        content_ids: [product.id],
        content_name: product.name,
        content_category: product.category,
        content_type: "product",
        contents: [{ id: product.id, quantity: 1, item_price: itemPrice }],
        value: itemPrice,
        currency: "BRL",
        num_items: 1,
      });
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [product, onClose]);

  if (!product) return null;

  const isDrinkBuilder =
    product.customizationMode === "copao" || product.customizationMode === "combo";

  const selectedVariant =
    product.variants?.find((v) => v.id === variantId) ?? product.variants?.[0];
  const selectedEnergy = energyOptions.find((e) => e.id === energyId);
  const selectedIce = ICE_FLAVOR_OPTIONS.find((i) => i.id === iceId);

  const baseUnitPrice = (() => {
    if (selectedVariant) {
      if (typeof selectedVariant.priceOverrideCents === "number") {
        return selectedVariant.priceOverrideCents;
      }
      return product.basePriceCents + selectedVariant.priceDeltaCents;
    }
    return product.basePriceCents;
  })();

  const energyDelta = isDrinkBuilder ? (selectedEnergy?.priceCents ?? 0) : 0;
  const iceDelta = isDrinkBuilder ? (selectedIce?.priceCents ?? 0) : 0;
  const addonsDelta = isDrinkBuilder
    ? addonIds.reduce((sum, id) => {
        const found = ADDON_OPTIONS.find((a) => a.id === id);
        return sum + (found?.priceCents ?? 0);
      }, 0)
    : 0;

  const unitTotalCents = baseUnitPrice + energyDelta + iceDelta + addonsDelta;
  const grandTotalCents = unitTotalCents * quantity;
  const canAdd =
    !isDrinkBuilder || (Boolean(selectedEnergy) && Boolean(selectedIce));

  const toggleAddon = (id: string) => {
    setAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectEnergy = (optionId: string) => {
    setEnergyId(optionId);
    const opt = energyOptions.find((o) => o.id === optionId);
    setEnergySubFlavor(opt?.subFlavors?.[0] ?? null);
  };

  const handleAdd = () => {
    if (!canAdd) return;

    const chosenAddons = isDrinkBuilder
      ? addonIds
          .map((id) => ADDON_OPTIONS.find((a) => a.id === id))
          .filter((a): a is NonNullable<typeof a> => Boolean(a))
          .map((a) => ({ id: a.id, label: a.label, priceCents: a.priceCents }))
      : [];

    const energyLabel = selectedEnergy
      ? selectedEnergy.subFlavors && energySubFlavor
        ? `${selectedEnergy.label.replace(/ 250ml| 473ml| 2L/g, "")} (${energySubFlavor})`
        : selectedEnergy.label
      : null;

    addItem({
      productId: product.id,
      productName: product.name,
      category: product.category,
      image: product.image,
      quantity,
      unitPriceCents: unitTotalCents,
      variantId: selectedVariant?.id ?? null,
      variantLabel: selectedVariant?.label ?? null,
      energyOptionId: isDrinkBuilder ? (selectedEnergy?.id ?? null) : null,
      energyLabel: isDrinkBuilder ? energyLabel : null,
      energySubFlavor: isDrinkBuilder ? energySubFlavor : null,
      iceOptionId: isDrinkBuilder ? (selectedIce?.id ?? null) : null,
      iceLabel: isDrinkBuilder ? (selectedIce?.label ?? null) : null,
      addons: chosenAddons,
      notes: notes.trim() || null,
    });

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-[#272730] bg-[#141418] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-zinc-700" />
        </div>

        {/* Clean Header Banner */}
        <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[#1A1A20] sm:h-48">
          <DrinkImage
            src={product.image}
            alt={product.name}
            priority
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141418] via-[#141418]/50 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0B0B0E]/80 text-white backdrop-blur-sm transition hover:bg-[#0B0B0E]"
          >
            <X className="h-4.5 w-4.5" />
          </button>

          <div className="absolute right-0 bottom-0 left-0 px-5 pb-4">
            <h2 className="font-display text-xl font-bold leading-tight text-white sm:text-2xl">
              {product.name}
            </h2>
            <p className="mt-1 line-clamp-2 text-[13px] text-zinc-300">
              {product.description}
            </p>
            <p className="price-num mt-1.5 text-sm font-bold text-[#F5C518]">
              {formatBRL(baseUnitPrice)}
            </p>
          </div>
        </div>

        {/* Scrollable Builder Sections */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {product.variants && product.variants.length > 0 && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-white">
                  {product.variantLabel || "Escolha a opção"}
                </h3>
                <span className="rounded bg-[#23232C] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  Obrigatório
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {product.variants.map((variant) => {
                  const active = selectedVariant?.id === variant.id;
                  const displayPrice =
                    typeof variant.priceOverrideCents === "number"
                      ? formatBRL(variant.priceOverrideCents)
                      : variant.priceDeltaCents > 0
                        ? `+${formatBRL(variant.priceDeltaCents)}`
                        : "Incluso";

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setVariantId(variant.id)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                        active
                          ? "border-[#F5C518] bg-[#F5C518]/10 text-white"
                          : "border-[#272730] bg-[#1A1A20] text-zinc-300 hover:border-[#3A3A44]"
                      }`}
                    >
                      <span className="text-[13px] font-medium">{variant.label}</span>
                      <span
                        className={`price-num ml-2 shrink-0 text-xs font-semibold ${
                          active ? "text-[#F5C518]" : "text-zinc-400"
                        }`}
                      >
                        {displayPrice}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {isDrinkBuilder && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    1. Escolha o energético
                  </h3>
                  <p className="text-xs text-zinc-400">Selecione 1 opção</p>
                </div>
                <span className="rounded bg-[#23232C] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  Obrigatório
                </span>
              </div>

              <div className="space-y-2">
                {energyOptions.map((option) => {
                  const active = energyId === option.id;
                  return (
                    <div
                      key={option.id}
                      className={`rounded-xl border transition ${
                        active
                          ? "border-[#F5C518] bg-[#F5C518]/10"
                          : "border-[#272730] bg-[#1A1A20] hover:border-[#3A3A44]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectEnergy(option.id)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 ${
                              active
                                ? "border-[#F5C518] bg-[#F5C518]"
                                : "border-zinc-500"
                            }`}
                          >
                            {active && <span className="h-1.5 w-1.5 rounded-full bg-[#0B0B0E]" />}
                          </span>
                          <div>
                            <p className="text-[13px] font-semibold text-white">
                              {option.label}
                            </p>
                            {option.description && (
                              <p className="text-xs text-zinc-400">{option.description}</p>
                            )}
                          </div>
                        </div>
                        <span
                          className={`price-num shrink-0 text-xs font-semibold ${
                            option.priceCents === 0 ? "text-[#4ADE80]" : "text-[#F5C518]"
                          }`}
                        >
                          {option.priceCents === 0
                            ? "Incluso"
                            : `+${formatBRL(option.priceCents)}`}
                        </span>
                      </button>

                      {active && option.subFlavors && option.subFlavors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 border-t border-[#F5C518]/25 px-3.5 py-2.5">
                          {option.subFlavors.map((flavor) => {
                            const selected = energySubFlavor === flavor;
                            return (
                              <button
                                key={flavor}
                                type="button"
                                onClick={() => setEnergySubFlavor(flavor)}
                                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                                  selected
                                    ? "bg-[#F5C518] text-[#0B0B0E] font-semibold"
                                    : "border border-[#32323D] bg-[#141418] text-zinc-300 hover:border-zinc-500"
                                }`}
                              >
                                {flavor}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {isDrinkBuilder && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    2. Escolha o gelo de sabor
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {product.customizationMode === "combo"
                      ? "5 gelos inclusos — escolha o sabor principal"
                      : "Incluso no seu copão"}
                  </p>
                </div>
                <span className="rounded bg-[#23232C] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  Obrigatório
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {ICE_FLAVOR_OPTIONS.map((ice) => {
                  const active = iceId === ice.id;
                  return (
                    <button
                      key={ice.id}
                      type="button"
                      onClick={() => setIceId(ice.id)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-[#F5C518] bg-[#F5C518]/10 text-white"
                          : "border-[#272730] bg-[#1A1A20] text-zinc-300 hover:border-[#3A3A44]"
                      }`}
                    >
                      <span className="text-[13px] font-medium leading-snug">
                        {ice.label}
                      </span>
                      <span className="price-num shrink-0 text-[11px] font-semibold text-[#4ADE80]">
                        +R$ 0
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {isDrinkBuilder && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    3. Adicionais
                  </h3>
                  <p className="text-xs text-zinc-400">Opcional</p>
                </div>
              </div>

              <div className="space-y-2">
                {ADDON_OPTIONS.map((addon) => {
                  const checked = addonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                        checked
                          ? "border-[#F5C518] bg-[#F5C518]/10"
                          : "border-[#272730] bg-[#1A1A20] hover:border-[#3A3A44]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-[#F5C518] bg-[#F5C518] text-[#0B0B0E]"
                              : "border-zinc-500"
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        <div>
                          <p className="text-[13px] font-semibold text-white">{addon.label}</p>
                          {addon.description && (
                            <p className="text-xs text-zinc-400">{addon.description}</p>
                          )}
                        </div>
                      </div>
                      <span className="price-num shrink-0 text-xs font-semibold text-[#F5C518]">
                        +{formatBRL(addon.priceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <label
              htmlFor="item-notes"
              className="font-display mb-1.5 block text-sm font-semibold text-white"
            >
              Observações
            </label>
            <textarea
              id="item-notes"
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder='Ex: "Pouco gelo", "Mandar separado para não perder o gás"...'
              className="w-full resize-none rounded-xl border border-[#272730] bg-[#1A1A20] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#F5C518]"
            />
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-[#23232A] bg-[#111115] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-xl border border-[#2A2A33] bg-[#1A1A20]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
                className="flex h-11 w-10 items-center justify-center text-zinc-300 transition hover:text-white"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="price-num w-7 text-center text-sm font-bold text-white">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Aumentar quantidade"
                className="flex h-11 w-10 items-center justify-center text-zinc-300 transition hover:text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!canAdd}
              onClick={handleAdd}
              className="flex h-11 flex-1 items-center justify-between rounded-xl bg-[#22C55E] px-4 text-sm font-bold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Adicionar à sacola</span>
              <span className="price-num">{formatBRL(grandTotalCents)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
