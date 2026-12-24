"use client";

import { useState } from "react";
import { AgeGateModal } from "./AgeGateModal";
import { CartToast } from "./CartToast";
import { StoreHeader } from "./StoreHeader";
import { CatalogView } from "./CatalogView";
import { CartBottomBar } from "./CartBottomBar";
import { CartDrawer } from "./CartDrawer";

export function StorefrontShell() {
  const [search, setSearch] = useState("");

  const handleHeroSearchSubmit = () => {
    const el = document.getElementById("cardapio-inicio");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0E]">
      <AgeGateModal />
      <CartToast />
      <StoreHeader
        search={search}
        onSearchChange={setSearch}
        onSearchSubmit={handleHeroSearchSubmit}
      />
      <CatalogView search={search} onSearchChange={setSearch} />
      <CartBottomBar />
      <CartDrawer />
    </div>
  );
}
