import type { Metadata } from "next";
import { Archivo, Bebas_Neue } from "next/font/google";
import { CartProvider } from "@/lib/cart";
import { SITE } from "@/lib/config";
import "./globals.css";

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  variable: "--font-bebas",
});

const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  title: `${SITE.name} ${SITE.city} — sör, biliárd, meccsek`,
  description:
    "6 biliárdasztal, 6 darts pálya, 180+ ital és minden sportcsatorna Zalaegerszeg szívében. Rendelj online elvitelre vagy házhozszállítással.",
  openGraph: {
    title: `${SITE.name} ${SITE.city}`,
    description: "Sör, biliárd, meccsek — rendelj online.",
    locale: "hu_HU",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hu" className={`${bebas.variable} ${archivo.variable}`}>
      <body className="min-h-screen antialiased">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
