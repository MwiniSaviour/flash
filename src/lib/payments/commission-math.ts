/**
 * Commission math, with no dependencies.
 *
 * Rates are basis points and money is integer pesewas. Keeping the arithmetic
 * separate from the database makes it directly checkable.
 */

export type PlatformSettings = {
  goodsCommissionBps: number;
  selfDeliveryGoodsCommissionBps: number;
  deliveryCommissionBps: number;
  payoutHoldHours: number;
  /** Flat fee per attendee of a free event, in pesewas. */
  freeEventAttendeeFeePesewas: number;
  /** Ride fare surcharge per kilometre beyond the base, in pesewas. */
  ridePerKmPesewas: number;
  /** Parcel fare surcharge per kilometre beyond the base, in pesewas. */
  parcelPerKmPesewas: number;
  /** Delivery fee per kilometre beyond the base distance, in pesewas. */
  deliveryPerKmPesewas: number;
  /** Kilometres the delivery base fee covers. */
  deliveryBaseKm: number;
};

const settingsHost = globalThis as typeof globalThis & {
  __flashDemoSettings?: PlatformSettings;
};

export const DEMO_SETTINGS: PlatformSettings =
  settingsHost.__flashDemoSettings ??
  (settingsHost.__flashDemoSettings = {
    goodsCommissionBps: 300,
    selfDeliveryGoodsCommissionBps: 500,
    deliveryCommissionBps: 500,
  payoutHoldHours: 48,
  freeEventAttendeeFeePesewas: 100,
  ridePerKmPesewas: 100,
  parcelPerKmPesewas: 100,
  deliveryPerKmPesewas: 200,
  deliveryBaseKm: 3,
  });

export type CommissionInput = {
  itemsPesewas: number;
  deliveryFeePesewas: number;
  selfDelivery: boolean;
  settings: PlatformSettings;
};

export type Commission = {
  goodsPesewas: number;
  deliveryPesewas: number;
  totalPesewas: number;
  sellerNetPesewas: number;
  driverPesewas: number;
  totalChargedPesewas: number;
};

function bps(amount: number, basisPoints: number): number {
  return Math.max(0, Math.round((amount * basisPoints) / 10_000));
}

/** Splits a payment into commission, seller net and held driver payout. */
export function computeCommission(input: CommissionInput): Commission {
  const items = Math.max(0, Math.round(input.itemsPesewas));
  const delivery = Math.max(0, Math.round(input.deliveryFeePesewas));

  const goodsBps = input.selfDelivery
    ? input.settings.selfDeliveryGoodsCommissionBps
    : input.settings.goodsCommissionBps;

  const goodsPesewas = bps(items, goodsBps);
  const deliveryPesewas = input.selfDelivery ? 0 : bps(delivery, input.settings.deliveryCommissionBps);

  return {
    goodsPesewas,
    deliveryPesewas,
    totalPesewas: goodsPesewas + deliveryPesewas,
    // A self-delivering seller keeps the delivery charge; otherwise the
    // platform takes its delivery commission out of the driver's fee.
    sellerNetPesewas: items - goodsPesewas + (input.selfDelivery ? delivery : 0),
    driverPesewas: input.selfDelivery ? 0 : delivery - deliveryPesewas,
    totalChargedPesewas: items + delivery,
  };
}

/**
 * Ticket commission. A free tier costs the attendee nothing: the planner owes
 * a flat fee per attendee. A paid tier keeps the percentage model.
 */
export function computeTicketCommission(input: {
  unitPricePesewas: number;
  quantity: number;
  settings: PlatformSettings;
}): { commissionPesewas: number; amountDuePesewas: number } {
  const quantity = Math.max(0, Math.round(input.quantity));
  const unit = Math.max(0, Math.round(input.unitPricePesewas));

  if (unit === 0) {
    const fee = Math.max(0, Math.round(input.settings.freeEventAttendeeFeePesewas));
    return { commissionPesewas: quantity * fee, amountDuePesewas: 0 };
  }

  const items = unit * quantity;
  return {
    commissionPesewas: bps(items, input.settings.goodsCommissionBps),
    amountDuePesewas: items,
  };
}
