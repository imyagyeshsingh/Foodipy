"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { PublicMenuItem, VariantInfo, AddonInfo } from "./api";

export interface CartLineItem {
  cartItemId: string;
  dish: PublicMenuItem;
  quantity: number;
  selectedVariant?: VariantInfo | null;
  selectedAddons: AddonInfo[];
  instructions?: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

interface CartContextType {
  items: CartLineItem[];
  addItem: (
    dish: PublicMenuItem,
    quantity: number,
    selectedVariant?: VariantInfo | null,
    selectedAddons?: AddonInfo[],
    instructions?: string
  ) => void;
  updateQuantity: (cartItemId: string, delta: number) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalMinor: number;
  formattedSubtotal: string;
  currency: string;
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLineItem[]>([]);

  // Calculate unit price for an item configuration
  const computeUnitPrice = (
    dish: PublicMenuItem,
    variant?: VariantInfo | null,
    addons: AddonInfo[] = []
  ): number => {
    let price = dish.price_minor;
    if (variant) price += variant.price_delta_minor;
    addons.forEach((a) => (price += a.price_minor));
    return price;
  };

  const addItem = (
    dish: PublicMenuItem,
    quantity: number,
    selectedVariant?: VariantInfo | null,
    selectedAddons: AddonInfo[] = [],
    instructions?: string
  ) => {
    const sortedAddonIds = [...selectedAddons].map((a) => a.id).sort().join("-");
    const cartItemId = `${dish.id}__${selectedVariant?.id || "default"}__${sortedAddonIds}__${instructions || ""}`;
    const unitPriceMinor = computeUnitPrice(dish, selectedVariant, selectedAddons);

    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.cartItemId === cartItemId);
      if (existingIndex > -1) {
        const next = [...prev];
        const newQty = next[existingIndex].quantity + quantity;
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: newQty,
          lineTotalMinor: unitPriceMinor * newQty,
        };
        return next;
      }
      return [
        ...prev,
        {
          cartItemId,
          dish,
          quantity,
          selectedVariant,
          selectedAddons,
          instructions,
          unitPriceMinor,
          lineTotalMinor: unitPriceMinor * quantity,
        },
      ];
    });
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.cartItemId === cartItemId) {
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return {
              ...item,
              quantity: nextQty,
              lineTotalMinor: item.unitPriceMinor * nextQty,
            };
          }
          return item;
        })
        .filter(Boolean) as CartLineItem[]
    );
  };

  const removeItem = (cartItemId: string) => {
    setItems((prev) => prev.filter((i) => i.cartItemId !== cartItemId));
  };

  const clearCart = () => setItems([]);

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotalMinor = items.reduce((acc, i) => acc + i.lineTotalMinor, 0);
  const currency = items[0]?.dish.currency || "INR";
  const formattedSubtotal = `${currency === "INR" ? "₹" : "$"}${(subtotalMinor / 100).toFixed(2)}`;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalCount,
        subtotalMinor,
        formattedSubtotal,
        currency,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
