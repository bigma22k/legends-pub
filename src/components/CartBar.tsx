"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatHuf } from "@/lib/config";

export function CartBar() {
  const { count, total } = useCart();
  if (count === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-4 z-30 px-4">
      <Link
        href="/checkout"
        className="mx-auto flex max-w-xl items-center justify-between rounded-2xl bg-felt px-5 py-4 text-felt-ink shadow-lg transition hover:brightness-110"
      >
        <span className="text-sm">
          {count} tétel a kosárban
        </span>
        <span className="font-semibold">{formatHuf(total)} · Tovább →</span>
      </Link>
    </div>
  );
}
