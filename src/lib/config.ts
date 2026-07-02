// Business rules in one place
export const SITE = {
  name: "Legends Pub",
  city: "Zalaegerszeg",
  address: "Vizslaparki út 48, 8900 Zalaegerszeg",
  phone: "+36 30 685 8263",
};

export const ORDERING = {
  currency: "huf",
  deliveryFeeHuf: 990,
  freeDeliveryOverHuf: 12000,
  minDeliveryOrderHuf: 5000,
  // Stripe requires HUF amounts in fillér, divisible by 100
  toStripeAmount: (huf: number) => huf * 100,
};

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
