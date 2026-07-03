"use client";

import {
  createContext, useContext, useEffect, useMemo, useState,
} from "react";
import type { CartLine, Fulfillment, MenuItem } from "./types";
import { deliveryFee } from "./config";

/** Two lines are the same iff item and addon set match. */
export function lineKey(item: MenuItem, addons: MenuItem[] = []) {
  return [item.id, ...addons.map((a) => a.id).sort()].join("+");
}

export function linePrice(line: CartLine) {
  return (
    line.item.price_huf +
    line.addons.reduce((s, a) => s + a.price_huf, 0)
  );
}

interface CartState {
  lines: CartLine[];
  fulfillment: Fulfillment;
  setFulfillment: (f: Fulfillment) => void;
  add: (item: MenuItem, addons?: MenuItem[]) => void;
  remove: (key: string) => void;
  setQuantity: (key: string, qty: number) => void;
  clear: () => void;
  count: number;
  subtotal: number;
  fee: number;
  total: number;
}

const CartContext = createContext<CartState | null>(null);
// v2: lines carry addons; also invalidates carts from before the menu re-seed
const STORAGE_KEY = "legends-cart-v2";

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

  const add = (item: MenuItem, addons: MenuItem[] = []) =>
    setLines((prev) => {
      const key = lineKey(item, addons);
      const existing = prev.find((l) => lineKey(l.item, l.addons) === key);
      if (existing) {
        return prev.map((l) =>
          lineKey(l.item, l.addons) === key
            ? { ...l, quantity: l.quantity + 1 }
            : l,
        );
      }
      return [...prev, { item, addons, quantity: 1 }];
    });

  const remove = (key: string) =>
    setLines((prev) => prev.filter((l) => lineKey(l.item, l.addons) !== key));

  const setQuantity = (key: string, qty: number) =>
    qty <= 0
      ? remove(key)
      : setLines((prev) =>
          prev.map((l) =>
            lineKey(l.item, l.addons) === key ? { ...l, quantity: qty } : l,
          ),
        );

  const clear = () => setLines([]);

  const { count, subtotal, fee, total } = useMemo(() => {
    const subtotal = lines.reduce(
      (sum, l) => sum + linePrice(l) * l.quantity, 0,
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
