"use client";

import {
  createContext, useContext, useEffect, useMemo, useState,
} from "react";
import type { CartLine, Fulfillment, MenuItem } from "./types";
import { deliveryFee } from "./config";

interface CartState {
  lines: CartLine[];
  fulfillment: Fulfillment;
  setFulfillment: (f: Fulfillment) => void;
  add: (item: MenuItem) => void;
  remove: (itemId: string) => void;
  setQuantity: (itemId: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  fee: number;
  total: number;
}

const CartContext = createContext<CartState | null>(null);
const STORAGE_KEY = "legends-cart-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        setLines(saved.lines ?? []);
        setFulfillment(saved.fulfillment ?? "pickup");
      }
    } catch { /* corrupt storage: start fresh */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, fulfillment }));
  }, [lines, fulfillment, hydrated]);

  const add = (item: MenuItem) =>
    setLines((prev) => {
      const existing = prev.find((l) => l.item.id === item.id);
      if (existing) {
        return prev.map((l) =>
          l.item.id === item.id ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      return [...prev, { item, quantity: 1 }];
    });

  const remove = (itemId: string) =>
    setLines((prev) => prev.filter((l) => l.item.id !== itemId));

  const setQuantity = (itemId: string, qty: number) =>
    qty <= 0
      ? remove(itemId)
      : setLines((prev) =>
          prev.map((l) => (l.item.id === itemId ? { ...l, quantity: qty } : l)),
        );

  const clear = () => setLines([]);

  const { count, subtotal, fee, total } = useMemo(() => {
    const subtotal = lines.reduce(
      (sum, l) => sum + l.item.price_huf * l.quantity, 0,
    );
    const fee = fulfillment === "delivery" && subtotal > 0 ? deliveryFee(subtotal) : 0;
    return {
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal,
      fee,
      total: subtotal + fee,
    };
  }, [lines, fulfillment]);

  return (
    <CartContext.Provider
      value={{
        lines, fulfillment, setFulfillment,
        add, remove, setQuantity, clear,
        count, subtotal, fee, total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
