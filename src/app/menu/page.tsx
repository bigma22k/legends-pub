import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/Header";
import { CartBar } from "@/components/CartBar";
import { MenuBrowser } from "@/components/MenuBrowser";
import type { Category, MenuItem } from "@/lib/types";

export const revalidate = 300; // menu changes rarely; ISR every 5 min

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

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-5 pb-32 pt-8">
        <h1 className="text-4xl">Étlap &amp; italok</h1>
        <MenuBrowser
          categories={(categories ?? []) as Category[]}
          items={(items ?? []) as MenuItem[]}
        />
      </main>
      <CartBar />
    </>
  );
}
