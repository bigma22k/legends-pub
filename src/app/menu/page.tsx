import { statSync } from "fs";
import path from "path";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/Header";
import { CartBar } from "@/components/CartBar";
import { MenuBrowser } from "@/components/MenuBrowser";
import type { Category, MenuItem } from "@/lib/types";

export const revalidate = 300; // menu changes rarely; ISR every 5 min

// Generated placeholder tiles are a few KB; real food photos are much
// bigger. Placeholder (or missing) images render without the lightbox.
const PLACEHOLDER_MAX_BYTES = 10_000;

function isPlaceholderImage(imagePath: string): boolean {
  try {
    const size = statSync(path.join(process.cwd(), "public", imagePath)).size;
    return size < PLACEHOLDER_MAX_BYTES;
  } catch {
    return true; // missing file: nothing to expand
  }
}

export default async function MenuPage() {
  const supabase = await createClient();
  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase
      .from("menu_items")
      .select("*")
      .eq("is_available", true)
      .order("sort_order"),
  ]);

  const imagePaths = [
    ...new Set(
      ((items ?? []) as MenuItem[])
        .map((i) => i.image_path)
        .filter((p): p is string => !!p),
    ),
  ];
  const placeholderPaths = imagePaths.filter(isPlaceholderImage);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-5 pb-32 pt-8">
        <h1 className="text-4xl">Étlap &amp; italok</h1>
        <MenuBrowser
          categories={(categories ?? []) as Category[]}
          items={(items ?? []) as MenuItem[]}
          placeholderPaths={placeholderPaths}
        />
      </main>
      <CartBar />
    </>
  );
}
