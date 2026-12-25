"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { trackMetaEvent } from "@/lib/meta-pixel";

export interface CartAddon {
  id: string;
  label: string;
  priceCents: number;
}

export interface CartItem {
  key: string;
  productId: string;
  productName: string;
  category: string;
  image: string;
  quantity: number;
  unitPriceCents: number;
  variantId?: string | null;
  variantLabel?: string | null;
  energyOptionId?: string | null;
  energyLabel?: string | null;
  energySubFlavor?: string | null;
  iceOptionId?: string | null;
  iceLabel?: string | null;
  addons: CartAddon[];
  notes?: string | null;
}

export interface CartToastState {
  id: number;
  title: string;
  subtitle: string;
}

interface AddCartItemInput extends Omit<CartItem, "key"> {}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalCents: number;
  isDrawerOpen: boolean;
  isHydrated: boolean;
  toast: CartToastState | null;
  dismissToast: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: AddCartItemInput) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "adega011_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

function buildItemKey(item: AddCartItemInput): string {
  const addonPart = item.addons
    .map((a) => a.id)
    .sort()
    .join(",");
  return [
    item.productId,
    item.variantId || "",
    item.energyOptionId || "",
    item.energySubFlavor || "",
    item.iceOptionId || "",
    addonPart,
    (item.notes || "").trim().toLowerCase(),
  ].join("|");
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [toast, setToast] = useState<CartToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }, [items, isHydrated]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const addItem = useCallback((input: AddCartItemInput) => {
    const key = buildItemKey(input);
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key
            ? { ...i, quantity: Math.min(50, i.quantity + input.quantity) }
            : i
        );
      }
      return [...prev, { ...input, key }];
    });

    const summaryParts = [
      input.variantLabel,
      input.energyLabel,
      input.iceLabel,
    ].filter(Boolean);

    const itemPrice = Number((input.unitPriceCents / 100).toFixed(2));
    trackMetaEvent("AddToCart", {
      content_name: input.productName,
      content_category: input.category,
      content_ids: [input.productId],
      content_type: "product",
      contents: [
        { id: input.productId, quantity: input.quantity, item_price: itemPrice },
      ],
      value: Number(((input.unitPriceCents * input.quantity) / 100).toFixed(2)),
      currency: "BRL",
      num_items: input.quantity,
    });

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({
      id: Date.now(),
      title: `${input.quantity}x ${input.productName}`,
      subtitle:
        summaryParts.length > 0
          ? summaryParts.join(" • ")
          : "Adicionado à sua sacola • Frete Grátis SP",
    });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => i.key !== key);
      }
      return prev.map((i) =>
        i.key === key ? { ...i, quantity: Math.min(50, quantity) } : i
      );
    });
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setIsDrawerOpen(false);
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotalCents = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotalCents,
      isDrawerOpen,
      isHydrated,
      toast,
      dismissToast,
      openDrawer,
      closeDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      itemCount,
      subtotalCents,
      isDrawerOpen,
      isHydrated,
      toast,
      dismissToast,
      openDrawer,
      closeDrawer,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart deve ser usado dentro de CartProvider");
  }
  return ctx;
}
