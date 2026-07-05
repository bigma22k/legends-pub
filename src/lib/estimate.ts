import type { Fulfillment } from "./types";

// Delivery/pickup time estimate — a live snapshot based on how many orders
// are already queued in the kitchen, not a fixed promise. Recalculated on
// every checkout page load / order creation; never adjusted afterwards.
export const ESTIMATE = {
  baseMinutes: 20, // kitchen prep time with an empty queue
  perQueuedOrderMinutes: 4, // extra minutes per order already being cooked
  maxQueuedOrders: 10, // queue effect caps out here (avoids silly numbers)
  deliveryExtraMinutes: 20, // courier travel time on top of pickup-ready
  maxMinutes: 75,
};

/**
 * `queuedOrders` = count of orders currently in paid/preparing (i.e. the
 * kitchen still owes food for them) — orders already `ready` don't add to
 * the prep queue.
 */
export function estimateReadyMinutes(
  queuedOrders: number,
  fulfillment: Fulfillment,
): number {
  const queueMinutes =
    Math.min(queuedOrders, ESTIMATE.maxQueuedOrders) *
    ESTIMATE.perQueuedOrderMinutes;
  const prepMinutes = ESTIMATE.baseMinutes + queueMinutes;
  const total =
    fulfillment === "delivery"
      ? prepMinutes + ESTIMATE.deliveryExtraMinutes
      : prepMinutes;
  return Math.min(total, ESTIMATE.maxMinutes);
}

const timeFmt = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "Europe/Budapest",
  hour: "2-digit",
  minute: "2-digit",
});

/** "18:45 körül" for an estimated_ready_at timestamp. */
export function formatEstimate(iso: string): string {
  return `${timeFmt.format(new Date(iso))} körül`;
}
