"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";

export function Header() {
  const { count } = useCart();
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-charcoal/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="h-6 w-2 rounded-sm bg-legend" aria-hidden />
          <span className="display text-2xl tracking-wider">
            LEGENDS <span className="text-brass">PUB</span>
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <Link href="/menu" className="text-fog transition hover:text-chalk">
            Étlap
          </Link>
          <Link
            href="/#esemenyek"
            className="hidden text-fog transition hover:text-chalk sm:block"
          >
            Események
          </Link>
          <Link
            href="/checkout"
            className="relative rounded-lg border border-line-strong px-3.5 py-2 font-medium transition hover:border-fog"
          >
            Kosár
            {count > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-legend px-1 text-[11px] font-semibold text-legend-ink">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  );
}
