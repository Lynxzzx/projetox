"use client";

import Link from "next/link";
import {
  ArrowDown,
  Bike,
  Clock,
  CreditCard,
  MapPin,
  PackageSearch,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  User,
  X,
} from "lucide-react";
import { HERO_BANNER_IMAGE, STORE_INFO } from "@/data/catalog";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { formatBRL } from "@/lib/format";
import { DrinkImage } from "./DrinkImage";

interface StoreHeaderProps {
  search: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
}

export function StoreHeader({
  search,
  onSearchChange,
  onSearchSubmit,
}: StoreHeaderProps) {
  const { itemCount, subtotalCents, openDrawer } = useCart();
  const { user } = useAuth();
  const firstName = user?.name?.trim().split(/\s+/)[0] || null;

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <header className="bg-[#0B0B0E]">
      {/* Real-Store Top Navigation Bar */}
      <div className="border-b border-[#23232A] bg-[#0B0B0E]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:gap-5">
          {/* Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5C518] text-sm font-extrabold tracking-tight text-[#0B0B0E] font-display">
              VB
            </div>
            <div className="leading-tight">
              <span className="font-display block text-[17px] font-bold tracking-tight text-white">
                {STORE_INFO.name}
              </span>
              <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                <MapPin className="h-3 w-3 text-[#F5C518]" />
                São Paulo, SP
              </span>
            </div>
          </Link>

          {/* Integrated Center Search (Desktop) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="hidden max-w-md flex-1 md:block"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar whisky, gin, combo, cerveja..."
                className="h-10 w-full rounded-xl border border-[#2A2A33] bg-[#141418] pr-9 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#F5C518]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Limpar busca"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </form>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/rastrear"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#23232A] bg-[#141418] px-3 text-xs font-medium text-zinc-300 transition hover:border-[#3A3A44] hover:text-white"
              title="Rastrear pedido"
            >
              <PackageSearch className="h-3.5 w-3.5 text-[#F5C518]" />
              <span className="hidden lg:inline">Rastrear</span>
            </Link>

            <Link
              href="/conta"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#23232A] bg-[#141418] px-3 text-xs font-medium text-zinc-200 transition hover:border-[#3A3A44] hover:text-white"
              title={user ? "Minha conta e pedidos" : "Entrar ou criar conta"}
            >
              <User className="h-3.5 w-3.5 text-zinc-400" />
              <span className="hidden sm:inline">{firstName ? firstName : "Entrar"}</span>
              {user && <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />}
            </Link>

            <Link
              href="/admin/pedidos"
              className="hidden h-10 items-center gap-1.5 rounded-xl border border-[#23232A] bg-[#141418] px-3 text-xs font-medium text-zinc-300 transition hover:border-[#3A3A44] hover:text-white xl:inline-flex"
              title="Painel da loja"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" />
              <span>Painel</span>
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition active:scale-[0.98] ${
                itemCount > 0
                  ? "bg-[#22C55E] text-[#0B0B0E] hover:bg-[#16A34A] hover:text-white"
                  : "border border-[#2A2A33] bg-[#141418] text-zinc-200 hover:border-[#3F3F4A] hover:text-white"
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="price-num">
                {itemCount > 0 ? `${itemCount} • ${formatBRL(subtotalCents)}` : "Sacola"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="px-4 pb-3 md:hidden"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar copão, combo, cerveja..."
              className="h-10 w-full rounded-xl border border-[#2A2A33] bg-[#141418] pr-9 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#F5C518]"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Limpar busca"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Compact Commercial Hero Banner */}
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <div className="relative overflow-hidden rounded-2xl border border-[#23232A] bg-[#141418]">
          <DrinkImage
            src={HERO_BANNER_IMAGE}
            alt="Drinks e copões gelados na Veluxa Bebidas São Paulo"
            priority
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0E]/96 via-[#0B0B0E]/82 to-[#0B0B0E]/25" />

          <div className="relative z-10 flex min-h-[235px] flex-col justify-center px-5 py-7 sm:min-h-[270px] sm:px-9 sm:py-9">
            {/* Clean Status Line */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-zinc-200">
              <span className="inline-flex items-center gap-1.5 text-[#4ADE80] font-semibold">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                Aberto agora
              </span>
              <span className="text-zinc-500">•</span>
              <span>18h às 05h</span>
              <span className="text-zinc-500">•</span>
              <span className="text-white">Frete grátis em São Paulo</span>
            </div>

            {/* Legible Semi-Modern Headline */}
            <h1 className="font-display mt-3 max-w-xl text-[2rem] leading-[1.08] font-bold tracking-tight text-white sm:text-[2.65rem]">
              Copão gelado e combo completo em{" "}
              <span className="text-[#F5C518]">20 a 40 min.</span>
            </h1>

            <p className="mt-2.5 max-w-lg text-[14px] leading-relaxed text-zinc-300 sm:text-[15px]">
              Bebidas originais, gelo de sabor e taxa zero de entrega em toda São Paulo -
              Capital. Pague rápido com Pix ou Cartão.
            </p>

            {/* Practical CTAs */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => scrollToSection("ofertas-hoje")}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#22C55E] px-5 text-sm font-semibold text-[#0B0B0E] transition hover:bg-[#16A34A] hover:text-white active:scale-[0.98]"
              >
                Ver ofertas de hoje
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("cat-combos")}
                className="inline-flex h-11 items-center rounded-xl border border-white/20 bg-[#0B0B0E]/60 px-5 text-sm font-medium text-white backdrop-blur-sm transition hover:border-white/40 hover:bg-[#0B0B0E]/85 active:scale-[0.98]"
              >
                Combos de Garrafa
              </button>
            </div>
          </div>
        </div>

        {/* Store Metadata Bar (Real Delivery App Style) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-[#23232A] bg-[#141418] px-4 py-2.5 text-xs text-zinc-300 sm:text-[13px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <Star className="h-3.5 w-3.5 fill-[#F5C518] text-[#F5C518]" />
            4,9 <span className="font-normal text-zinc-400">(1.500+ pedidos)</span>
          </span>

          <span className="hidden h-3.5 w-px bg-[#272730] sm:inline-block" />

          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
            Entrega: <strong className="font-semibold text-white">{STORE_INFO.etaText}</strong>
          </span>

          <span className="hidden h-3.5 w-px bg-[#272730] sm:inline-block" />

          <span className="inline-flex items-center gap-1.5">
            <Bike className="h-3.5 w-3.5 text-[#22C55E]" />
            Frete: <strong className="font-semibold text-[#4ADE80]">Grátis (SP Capital)</strong>
          </span>

          <span className="hidden h-3.5 w-px bg-[#272730] md:inline-block" />

          <span className="inline-flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5 text-zinc-400" />
            Pix e Cartão
          </span>

          <span className="ml-auto hidden rounded-md border border-[#2A2A33] bg-[#1A1A20] px-2 py-0.5 text-[11px] font-medium text-zinc-400 lg:inline-block">
            Venda proibida para menores de 18 anos
          </span>
        </div>
      </div>
    </header>
  );
}
