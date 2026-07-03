export type Fulfillment = "pickup" | "delivery";

export type OrderStatus =
  | "pending" | "paid" | "preparing" | "ready"
  | "out_for_delivery" | "completed" | "cancelled";

export interface Category {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price_huf: number;
  is_available: boolean;
  is_promo: boolean;
  allergens: number[];
  sort_order: number;
}

export interface CartLine {
  item: MenuItem;
  quantity: number;
  /** Selected add-ons (e.g. pizza toppings) — priced on top of the item. */
  addons: MenuItem[];
}
