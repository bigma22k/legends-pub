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
  image_path: string | null;
  vat_rate: number;
  sort_order: number;
}

export type StaffRole = "admin" | "konyha" | "futar";

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  default_address: string | null;
  is_staff: boolean;
  staff_role: StaffRole;
}

export interface PubEvent {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  entry_fee_huf: number | null;
  capacity: number | null;
  recurrence: "weekly" | null;
  is_published: boolean;
}

export interface CartLine {
  item: MenuItem;
  quantity: number;
  /** Selected add-ons (e.g. pizza toppings) — priced on top of the item. */
  addons: MenuItem[];
}
