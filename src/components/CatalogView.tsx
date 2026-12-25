"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Beer,
  Clock,
  CreditCard,
  MapPin,
  Martini,
  Package,
  Plus,
  Snowflake,
  Wine,
} from "lucide-react";
import {
  CATEGORIES,
  PRODUCTS,
  STORE_INFO,
  type CategoryId,
  type Product,
} from "@/data/catalog";
import { formatBRL } from "@/lib/format";
import { useCart } from "@/context/CartContext";
import { openPrivacyPreferences } from "@/lib/consent";
import { DrinkImage } from "./DrinkImage";
import { ProductModal } from "./ProductModal";

interface CatalogViewProps {
  search: string;
  onSearchChange: (val: string) => void;
}

const CATEGORY_ICONS: Record<CategoryId, React.ComponentType<{ className?: string }>> = {
  "copao-whisky": Wine,
  "copao-gin-vodka": Martini,
  combos: Package,
  cervejas: Beer,
  conveniencia: Snowflake,
};

const FEATURED_IDS = [
  "combo-red-label-1l",
  "copao-jack-daniels-700",
  "heineken-ln-330",
  "copao-gin-sabores-700",
];

function getDiscountPercent(baseCents: number, originalCents?: number): number | null {
  if (!originalCents || originalCents <= baseCents) return null;
  return Math.round(((originalCents - baseCents) / originalCents) * 100);
}

export function CatalogView({ search, onSearchChange }: CatalogViewProps) {
  const { addItem, itemCount } = useCart();
  const [activeCategory, setActiveCategory] = useState<CategoryId>(CATEGORIES[0].id);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quickAddedId, setQuickAddedId] = useState<string | null>(null);

  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const normalizedQuery = useMemo(
    () =>
      search
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim(),
    [search]
  );

  const filteredByCategory = useMemo(() => {
    const map: Record<CategoryId, Product[]> = {
      "copao-whisky": [],
      "copao-gin-vodka": [],
      combos: [],
      cervejas: [],
      conveniencia: [],
    };

    for (const product of PRODUCTS) {
      if (normalizedQuery) {
        const hay = `${product.name} ${product.description} ${product.badge || ""} ${
          product.variants?.map((v) => v.label).join(" ") || ""
        }`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        if (!hay.includes(normalizedQuery)) continue;
      }
      map[product.category].push(product);
    }

    return map;
  }, [normalizedQuery]);

  const totalMatches = useMemo(
    () => Object.values(filteredByCategory).reduce((acc, list) => acc + list.length, 0),
    [filteredByCategory]
  );

  const featuredProducts = useMemo(
    () =>
      FEATURED_IDS.map((id) => PRODUCTS.find((p) => p.id === id)).filter(
        (p): p is Product => Boolean(p)
      ),
    []
  );

  useEffect(() => {
    if (normalizedQuery) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const catId = visible[0].target.getAttribute("data-category-id") as CategoryId;
          if (catId) setActiveCategory(catId);
        }
      },
      { rootMargin: "-120px 0px -65% 0px", threshold: 0.05 }
    );

    Object.values(sectionRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [normalizedQuery]);

  const scrollToCategory = (categoryId: CategoryId) => {
    setActiveCategory(categoryId);
    const el = sectionRefs.current[categoryId];
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  };

  const handleProductAction = (product: Product) => {
    if (product.customizationMode === "none") {
      addItem({
        productId: product.id,
        productName: product.name,
        category: product.category,
        image: product.image,
        quantity: 1,
        unitPriceCents: product.basePriceCents,
        addons: [],
      });
      setQuickAddedId(product.id);
      setTimeout(() => {
        setQuickAddedId((curr) => (curr === product.id ? null : curr));
      }, 950);
      return;
    }
    setSelectedProduct(product);
  };

  return (
    <div id="cardapio-inicio" className={itemCount > 0 ? "pb-24 md:pb-16" : "pb-16"}>
      {/* Clean Sticky Category Bar */}
      <div className="sticky top-0 z-30 mt-5 border-y border-[#23232A] bg-[#0B0B0E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5">
          <nav
            aria-label="Categorias do cardápio"
            className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto"
          >
            {CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category.id];
              const active = activeCategory === category.id && !normalizedQuery;
              const count = filteredByCategory[category.id].length;

              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => scrollToCategory(category.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold transition active:scale-[0.98] ${
                    active
                      ? "bg-[#F5C518] text-[#0B0B0E]"
                      : "bg-[#141418] text-zinc-300 border border-[#23232A] hover:border-[#3A3A44] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{category.shortName}</span>
                  {normalizedQuery && (
                    <span className="ml-0.5 rounded bg-black/25 px-1.5 text-[11px]">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <main className="mx-auto max-w-6xl space-y-12 px-4 pt-8">
        {/* Mais Pedidos Hoje — Clean 4-column Merchandising Showcase */}
        {!normalizedQuery && featuredProducts.length > 0 && (
          <section id="ofertas-hoje" aria-labelledby="featured-heading" className="scroll-mt-20">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <div>
                <h2
                  id="featured-heading"
                  className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl"
                >
                  Mais pedidos hoje
                </h2>
                <p className="mt-0.5 text-sm text-zinc-400">
                  Os favoritos de quem pede na Veluxa Bebidas em São Paulo
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featuredProducts.map((product) => {
                const discount = getDiscountPercent(
                  product.basePriceCents,
                  product.originalPriceCents
                );
                const customizable =
                  product.customizationMode === "copao" ||
                  product.customizationMode === "combo";

                return (
                  <article
                    key={product.id}
                    onClick={() => handleProductAction(product)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#23232A] bg-[#141418] transition hover:border-[#3A3A44] hover:bg-[#18181D]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1A1A20]">
                      <DrinkImage
                        src={product.image}
                        alt={product.name}
                        priority
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                      />
                      {discount && (
                        <span className="price-num absolute top-2.5 left-2.5 rounded-md bg-[#22C55E] px-2 py-0.5 text-[11px] font-bold text-[#0B0B0E]">
                          -{discount}%
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <h3 className="font-display line-clamp-1 text-[15px] font-semibold text-white group-hover:text-[#F5C518]">
                          {product.name}
                        </h3>
                        <p className="mt-1 line-clamp-1 text-xs text-zinc-400">
                          {product.description}
                        </p>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-baseline gap-2">
                          <span className="price-num text-lg font-bold text-white">
                            {formatBRL(product.basePriceCents)}
                          </span>
                          {product.originalPriceCents && (
                            <span className="price-num text-xs text-zinc-500 line-through">
                              {formatBRL(product.originalPriceCents)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleProductAction(product);
                          }}
                          className="mt-3 flex h-10 w-full items-center justify-center rounded-xl bg-[#1F1F27] text-xs font-semibold text-white border border-[#2E2E38] transition group-hover:border-[#22C55E] group-hover:bg-[#22C55E] group-hover:text-[#0B0B0E]"
                        >
                          {customizable ? "Montar pedido" : "Escolher opção"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Empty search state */}
        {normalizedQuery && totalMatches === 0 && (
          <div className="rounded-2xl border border-[#23232A] bg-[#141418] p-10 text-center">
            <p className="font-display text-lg font-bold text-white">
              Nenhum produto encontrado para &ldquo;{search}&rdquo;
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Tente buscar por Red Label, Jack, Gin, Heineken, Red Bull ou Combo.
            </p>
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="mt-5 rounded-xl bg-[#F5C518] px-5 py-2.5 text-sm font-semibold text-[#0B0B0E] transition hover:brightness-105"
            >
              Limpar busca
            </button>
          </div>
        )}

        {/* Category Sections — Scannable Horizontal Product Cards */}
        {CATEGORIES.map((category) => {
          const list = filteredByCategory[category.id];
          if (list.length === 0) return null;

          return (
            <section
              key={category.id}
              id={`cat-${category.id}`}
              data-category-id={category.id}
              ref={(el) => {
                sectionRefs.current[category.id] = el;
              }}
              className="scroll-mt-20"
            >
              <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-[#23232A] pb-3">
                <div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {category.name}
                  </h2>
                  <p className="mt-0.5 text-sm text-zinc-400">{category.description}</p>
                </div>
                <span className="shrink-0 text-xs font-medium text-zinc-500">
                  {list.length} {list.length === 1 ? "item" : "itens"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {list.map((product) => {
                  const customizable =
                    product.customizationMode === "copao" ||
                    product.customizationMode === "combo";
                  const justAdded = quickAddedId === product.id;
                  const discount = getDiscountPercent(
                    product.basePriceCents,
                    product.originalPriceCents
                  );

                  return (
                    <article
                      key={product.id}
                      onClick={() => handleProductAction(product)}
                      className="group flex cursor-pointer items-stretch justify-between gap-4 rounded-2xl border border-[#23232A] bg-[#141418] p-3.5 transition hover:border-[#3A3A44] hover:bg-[#18181D] sm:p-4"
                    >
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start gap-2">
                            <h3 className="font-display text-[15px] font-semibold leading-snug text-white group-hover:text-[#F5C518] sm:text-base">
                              {product.name}
                            </h3>
                          </div>

                          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-zinc-400">
                            {product.description}
                          </p>

                          {(discount || product.badge) && (
                            <div className="mt-2">
                              <span
                                className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  discount
                                    ? "bg-[#22C55E]/15 text-[#4ADE80]"
                                    : "bg-[#F5C518]/15 text-[#F5C518]"
                                }`}
                              >
                                {discount ? `-${discount}% hoje` : product.badge}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="mt-3.5 flex items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="price-num text-base font-bold text-white sm:text-[17px]">
                              {customizable || product.variants ? (
                                <span className="mr-1 font-sans text-xs font-normal text-zinc-400">
                                  a partir de
                                </span>
                              ) : null}
                              {formatBRL(product.basePriceCents)}
                            </span>
                            {product.originalPriceCents && (
                              <span className="price-num text-xs text-zinc-500 line-through">
                                {formatBRL(product.originalPriceCents)}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleProductAction(product);
                            }}
                            className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-3.5 text-xs font-semibold transition active:scale-[0.97] ${
                              justAdded
                                ? "bg-[#22C55E] text-[#0B0B0E]"
                                : "border border-[#2E2E38] bg-[#1C1C23] text-zinc-100 hover:border-[#22C55E] hover:bg-[#22C55E] hover:text-[#0B0B0E]"
                            }`}
                          >
                            {justAdded ? (
                              "Adicionado"
                            ) : customizable ? (
                              "Montar"
                            ) : product.customizationMode === "variant" ? (
                              "Opções"
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                Adicionar
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-xl border border-white/[0.06] bg-[#1A1A20] sm:h-[116px] sm:w-[116px]">
                        <DrinkImage
                          src={product.image}
                          alt={product.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>

      {/* Authentic 3-Column Store Footer */}
      <footer className="mt-16 border-t border-[#23232A] bg-[#111115]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 text-sm sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display flex h-7 w-7 items-center justify-center rounded-md bg-[#F5C518] text-xs font-extrabold text-[#0B0B0E]">
                VB
              </span>
              <span className="font-display text-base font-bold text-white">
                {STORE_INFO.name}
              </span>
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-zinc-400">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>{STORE_INFO.addressBase}</span>
            </p>
            <p className="mt-1.5 flex items-center gap-2 text-xs text-zinc-400">
              <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>{STORE_INFO.openingHours}</span>
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Regiões com Frete Grátis
            </h3>
            <p className="mt-2.5 text-xs leading-relaxed text-zinc-400">
              Bela Vista, Consolação, Pinheiros, Vila Madalena, Moema, Itaim Bibi, Vila
              Mariana, Tatuapé, Mooca, Santana e toda São Paulo - Capital.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              Pagamento e Gestão
            </h3>
            <p className="mt-2.5 flex items-center gap-2 text-xs text-zinc-400">
              <CreditCard className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>Pix Instantâneo e Cartão de Crédito via MisticPay</span>
            </p>
            <Link
              href="/admin/pedidos"
              className="mt-3 inline-block text-xs font-medium text-zinc-400 underline underline-offset-4 transition hover:text-white"
            >
              Acessar painel de pedidos
            </Link>
          </div>
        </div>

        <div className="border-t border-[#23232A] px-4 py-4 text-center text-[11px] text-zinc-500">
          <p>
            Venda de bebidas alcoólicas proibida para menores de 18 anos. Aprecie com
            moderação. Se beber, não dirija.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/privacidade"
              className="underline underline-offset-4 transition hover:text-zinc-300"
            >
              Política de Privacidade
            </Link>
            <button
              type="button"
              onClick={openPrivacyPreferences}
              className="underline underline-offset-4 transition hover:text-zinc-300"
            >
              Preferências de cookies
            </button>
          </div>
        </div>
      </footer>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
