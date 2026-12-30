import type { NotificationRefType } from "./types";

const money = (cedis: number) => `GHS ${cedis.toFixed(2)}`;

export function notificationHref(
  refType: NotificationRefType | null | undefined,
  refId: string | null | undefined,
): string {
  if (refType && refId) {
    const path: Record<NotificationRefType, string> = {
      order: "orders",
      ticket: "tickets",
      ride: "rides",
      parcel: "parcels",
    };
    return `/${path[refType]}/${encodeURIComponent(refId)}`;
  }
  return "/profile/notifications";
}

export function purchaseCopy(refType: NotificationRefType, reference: string, total: number) {
  const title = refType === "ticket" ? "Booking confirmed" : "Order confirmed";
  return {
    title,
    body: `${money(total)} · ${reference}. We'll update you as it moves.`,
    email: `${title}.\n\nReference ${reference} · ${money(total)}.\n\nThank you for choosing ScalDive.`,
  };
}

export function vendorOrderCopy(restaurant: string, itemCount: number, orderNumber: string) {
  const noun = `item${itemCount === 1 ? "" : "s"}`;
  return {
    title: "New order received",
    body: `${itemCount} ${noun} on order #${orderNumber} at ${restaurant}.`,
    email: `A new order (#${orderNumber}) with ${itemCount} ${noun} is waiting at ${restaurant}.`,
  };
}

export function managerSaleCopy(event: string, tier: string, quantity: number) {
  const noun = `ticket${quantity === 1 ? "" : "s"}`;
  return {
    title: "New ticket sale",
    body: `${quantity} × ${tier} for ${event} sold.`,
    email: `${quantity} ${noun} (${tier}) were sold for ${event}.`,
  };
}

export function paymentCopy(total: number, reference: string) {
  return {
    title: "Payment received",
    body: `${money(total)} received for ${reference}.`,
    email: `We received ${money(total)} for ${reference}. Your ScalDive payment is confirmed.`,
  };
}

export function bookingUpdateCopy(
  refType: "ride" | "parcel",
  status: string,
  reference: string,
): { title: string; body: string } | null {
  const courier = refType === "ride" ? "driver" : "courier";
  switch (status) {
    case "accepted":
      return {
        title: refType === "ride" ? "Driver assigned" : "Courier assigned",
        body: `${reference}: a ${courier} has been assigned and is heading to pick-up.`,
      };
    case "picked-up":
      return {
        title: "On the way",
        body: `${reference} has been picked up and is on the way.`,
      };
    case "en-route":
      return {
        title: "On the way",
        body: `${reference} is on the way to the drop-off.`,
      };
    case "arriving":
      return {
        title: refType === "ride" ? "Driver arriving" : "Courier arriving",
        body: `${reference}: your ${courier} is arriving at the drop-off.`,
      };
    case "failed":
    case "returned":
      return {
        title: "Booking updated",
        body: `${reference} could not be completed. Contact support and we will help.`,
      };
    default:
      return null;
  }
}

export function orderUpdateCopy(
  status: string,
  reference: string,
): { title: string; body: string } | null {
  switch (status) {
    case "preparing":
      return {
        title: "Order accepted",
        body: `The kitchen accepted ${reference} and started preparing it.`,
      };
    case "on the way":
      return {
        title: "Out for delivery",
        body: `${reference} left the kitchen and is on the way.`,
      };
    default:
      return null;
  }
}

export function completionCopy(refType: NotificationRefType, reference: string) {
  const order = refType === "order";
  const title = order ? "Order completed" : "Booking completed";
  return {
    title,
    body: `${reference} is complete. Thank you for using ScalDive.`,
    email: `${reference} is now complete.\n\nThank you for ${order ? "ordering" : "booking"} with ScalDive.`,
  };
}
