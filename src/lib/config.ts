// Business rules in one place
export const SITE = {
  name: "Legends Pub",
  city: "Zalaegerszeg",
  address: "Vizslaparki út 48, 8900 Zalaegerszeg",
  phone: "+36 30 1234 123454",
};

// Add-on rules: which categories offer selectable add-ons, and where the
// add-on items live. Source categories are hidden from the menu; their items
// attach to cart lines instead. `single` = at most one add-on per line.
export const ADDON_RULES: Record<
  string,
  { source: string; single?: boolean; title: string }
> = {
  pizzak: { source: "pizza-feltetek", title: "Extra feltétek (opcionális):" },
  burgerek: {
    source: "menu-koretek",
    single: true,
    title: "Menüben kéred? Válassz köretet (+800 Ft):",
  },
  wrapek: {
    source: "menu-koretek",
    single: true,
    title: "Menüben kéred? Válassz köretet (+800 Ft):",
  },
};
export const ADDON_SOURCE_SLUGS = [
  ...new Set(Object.values(ADDON_RULES).map((r) => r.source)),
];
export const MAX_ADDONS_PER_LINE = 18;

export const ORDERING = {
  currency: "huf",
  deliveryFeeHuf: 990,
  freeDeliveryOverHuf: 12000,
  minDeliveryOrderHuf: 5000,
  // Stripe requires HUF amounts in fillér, divisible by 100
  toStripeAmount: (huf: number) => huf * 100,
};

export const ORDER_STATUS_LABEL = {
  pending: "Fizetésre vár",
  paid: "Fizetve — hamarosan készítjük",
  preparing: "Készül",
  ready: "Átvehető a pultnál",
  out_for_delivery: "Úton hozzád",
  completed: "Teljesítve",
  cancelled: "Törölve",
} as const;

export function formatHuf(huf: number) {
  return new Intl.NumberFormat("hu-HU", {
    style: "currency",
    currency: "HUF",
    maximumFractionDigits: 0,
  }).format(huf);
}

export function deliveryFee(subtotal: number) {
  return subtotal >= ORDERING.freeDeliveryOverHuf ? 0 : ORDERING.deliveryFeeHuf;
}

// Delivery is limited to Zalaegerszeg. Free-text address check: city name
// (accent-insensitive) or an accepted zip code must appear.
export const DELIVERY_ZONE = {
  city: "Zalaegerszeg",
  zips: ["8900"],
};

export function isInDeliveryZone(address: string) {
  const norm = address
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  return (
    norm.includes(DELIVERY_ZONE.city.toLowerCase()) ||
    DELIVERY_ZONE.zips.some((z) => address.includes(z))
  );
}
