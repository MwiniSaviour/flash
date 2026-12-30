"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { SignInGate } from "@/components/auth/SignInGate";
import { Icon } from "@/components/flash/Icon";
import type { Schedule } from "@/components/flash/SchedulePicker";
import { LocationFields } from "@/components/flash/LocationFields";
import { LiveMap } from "@/components/flash/LiveMap";
import type { GeoPoint } from "@/lib/flash/geo";
import { SchedulePicker, scheduleInstant, scheduleLabel } from "@/components/flash/SchedulePicker";
import { SegmentedControl } from "@/components/flash/SegmentedControl";
import { Sheet } from "@/components/flash/Sheet";
import { Stepper } from "@/components/flash/Stepper";
import { PaymentMethods, PaymentNote, type PaymentMethodId } from "@/components/flash/PaymentMethods";
import { useToast } from "@/components/flash/ToastProvider";
import { Field, SectionHeading, StatusBadge } from "@/components/flash/ui";
import { sendParcel } from "@/lib/flash/actions";
import { payWithIntent } from "@/lib/payments/inline";
import {
  MAX_PARCELS,
  parcelSizes,
  parcelTypes,
  quoteParcel,
  type ParcelSize,
  type ParcelType,
} from "@/lib/flash/data/parcels";
import { cedis, distance } from "@/lib/flash/format";
import { searchPlaces } from "@/lib/flash/places";
import { parcelFareCedis, type TransportRates } from "@/lib/flash/pricing";
import type { SavedPlace } from "@/lib/flash/types";
import { cn } from "@/lib/utils";

import { useTripQuote } from "./useTripQuote";

/**
 * Send a parcel.
 *
 * A courier needs six answers: where it is picked up, who is receiving it and
 * where they are, what is inside it, how big it is, how many there are and
 * when it goes. The sheet asks them in that order and quotes from them, so the
 * price on the button is the price that will be charged.
 */
export function ParcelBooking({
  savedPlaces,
  rates,
  onClose,
}: {
  savedPlaces: SavedPlace[];
  rates: TransportRates;
  onClose: () => void;
}) {
  const [type, setType] = useState<ParcelType>(parcelTypes[0]);
  const [size, setSize] = useState<ParcelSize>("small");
  const [quantity, setQuantity] = useState(1);
  const [schedule, setSchedule] = useState<Schedule>({ mode: "now" });
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [pickupPoint, setPickupPoint] = useState<GeoPoint | null>(null);
  const [dropoffPoint, setDropoffPoint] = useState<GeoPoint | null>(null);
  const [dropoffLookup, setDropoffLookup] = useState<"idle" | "locating" | "unresolved">("idle");
  const lookupAbort = useRef<AbortController | null>(null);
  const [recipient, setRecipient] = useState("");
  const [phone, setPhone] = useState("");
  const [details, setDetails] = useState("");
  const [method, setMethod] = useState<PaymentMethodId>("momo");
  const [sent, setSent] = useState<{
    trackingNumber: string;
    demo: boolean;
    price: number;
  } | null>(null);
  const [isPending, startTransition] = useTransition();
  const notify = useToast();

  const tripQuote = useTripQuote(pickup, dropoff);
  const hasAddresses = Boolean(pickup.trim() && dropoff.trim());
  const routeReady = tripQuote.status === "ready";
  const distanceKm = routeReady ? tripQuote.distanceKm : 0;
  const durationMinutes = routeReady ? tripQuote.durationMinutes : 0;
  const quote = quoteParcel(type, size, distanceKm, rates);
  const sizeMultiplier = parcelSizes.find((entry) => entry.id === size)?.multiplier ?? 1;
  // Every parcel is charged on its own, so the count is what moves the price.
  const total = quote.price * quantity;

  /**
   * A saved place is stored as text, not coordinates. Resolve it before
   * quoting so tapping one behaves like picking a search result.
   */
  async function lookupDropoff(text: string) {
    lookupAbort.current?.abort();
    const controller = new AbortController();
    lookupAbort.current = controller;
    setDropoffLookup("locating");

    try {
      const results = await searchPlaces(text, controller.signal);
      if (controller.signal.aborted) return;
      const match = results[0];
      if (match) {
        setDropoffPoint({ lat: match.lat, lng: match.lng });
        setDropoffLookup("idle");
      } else {
        setDropoffLookup("unresolved");
      }
    } catch {
      if (!controller.signal.aborted) setDropoffLookup("unresolved");
    }
  }

  function chooseSavedDropoff(place: SavedPlace) {
    setDropoff(place.detail);
    setDropoffPoint(null);
    void lookupDropoff(place.detail);
  }

  useEffect(() => () => lookupAbort.current?.abort(), []);

  function dispatch() {
    startTransition(async () => {
      const result = await sendParcel({
        parcelType: type.id,
        parcelSize: size,
        quantity,
        pickup,
        dropoff,
        pickupPoint: pickupPoint ?? undefined,
        dropoffPoint: dropoffPoint ?? undefined,
        distanceKm,
        durationMinutes,
        recipient,
        phone,
        details,
        scheduledFor: scheduleInstant(schedule),
        paymentMethod: method === "cash" ? "pod" : method,
      });

      if (!result.ok) {
        notify(result.error);
        return;
      }

      const complete = () => {
        setSent({
          trackingNumber: result.data.trackingNumber,
          demo: result.data.demo,
          price: result.data.price,
        });
      };

      if (result.data.checkout) {
        await payWithIntent(result.data.checkout, complete);
        return;
      }

      complete();
    });
  }

  if (sent) {
    return (
      <Sheet title="Send a parcel" onClose={onClose}>
        <div className="rounded-[20px] border border-line/90 bg-surface p-5 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success-ink">
            <Icon name="check" size={28} />
          </span>
          <h3 className="mt-4 text-[21px] font-bold tracking-[-0.02em] text-ink">Parcel booked</h3>
          <p className="mx-auto mt-1.5 max-w-[34ch] text-[13.5px] leading-relaxed text-muted">
            {schedule.mode === "later"
              ? `Your ${quantity === 1 ? "parcel" : `${quantity} parcels`} of ${type.name.toLowerCase()} will be collected ${scheduleLabel(schedule)}. It is on the Track tab with its own reference.`
              : `A courier is being assigned for your ${quantity === 1 ? "parcel" : `${quantity} parcels`} of ${type.name.toLowerCase()}. It is on the Track tab now, with its own reference.`}
          </p>

          <div className="mt-4 rounded-[14px] bg-surface-2/70 px-4 py-3 text-left">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Tracking number</span>
              <span className="font-mono text-[13px] font-bold tracking-[0.06em] text-ink">
                {sent.trackingNumber}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Pick-up</span>
              <span className="truncate text-[12.5px] font-semibold text-ink">{pickup}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Drop-off</span>
              <span className="truncate text-[12.5px] font-semibold text-ink">{dropoff}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Distance</span>
              <span className="text-[12.5px] font-semibold text-ink">
                {distance(distanceKm)} · about {durationMinutes} min
              </span>
            </div>
            {pickupPoint && dropoffPoint ? (
              <LiveMap from={pickupPoint} to={dropoffPoint} className="mt-3 h-40 w-full rounded-[12px]" />
            ) : null}
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">When</span>
              <span className="truncate text-[12.5px] font-semibold text-ink">
                {scheduleLabel(schedule)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Recipient</span>
              <span className="truncate text-[12.5px] font-semibold text-ink">{recipient}</span>
            </div>
            {phone ? (
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-[12px] text-muted">Phone</span>
                <span className="truncate text-[12.5px] font-semibold text-ink">{phone}</span>
              </div>
            ) : null}
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Parcels</span>
              <span className="truncate text-[12.5px] font-semibold text-ink">
                {quantity} × {type.name}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="text-[12px] text-muted">Price</span>
              <span className="text-[12.5px] font-semibold text-ink">{cedis(sent.price)}</span>
            </div>
          </div>

          {sent.demo ? (
            <p className="mt-2 text-[12px] text-muted-soft">
              Paid with Paystack. This parcel cannot be saved to your account until a database is connected.
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-[48px] w-full rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover active:bg-brand-solid-pressed"
        >
          Done
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Send a parcel"
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11.5px] text-muted">
              {type.name} · {quantity === 1 ? "1 parcel" : `${quantity} parcels`}
            </p>
            <p className="text-[17px] font-bold tracking-[-0.02em] text-ink">
              {routeReady ? cedis(total) : "--"}
            </p>
          </div>
          <SignInGate
            label="Sign in to send"
            className="ml-auto inline-flex h-[48px] flex-1 items-center justify-center rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover"
          >
            <button
              type="button"
              onClick={dispatch}
              disabled={!routeReady || isPending}
              className="ml-auto inline-flex h-[48px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover active:bg-brand-solid-pressed disabled:opacity-80"
            >
              {!hasAddresses
                ? "Add pick-up & drop-off"
                : tripQuote.status === "loading"
                  ? "Checking fare"
                  : tripQuote.status === "error"
                    ? "Route unavailable"
                    : isPending
                      ? "Booking a courier."
                      : "Send parcel"}
              <Icon name="arrow-right" size={16} />
            </button>
          </SignInGate>
        </div>
      }
    >
      <section className="mb-5 rounded-[16px] border border-line/90 bg-surface p-3.5">
        <PaymentMethods value={method} onChange={(value) => setMethod(value)} />
        <PaymentNote />
      </section>

      <LocationFields
        pickup={pickup}
        dropoff={dropoff}
        onPickupChange={(value, point) => {
          setPickup(value);
          setPickupPoint(point ?? null);
        }}
        onDropoffChange={(value, point) => {
          lookupAbort.current?.abort();
          lookupAbort.current = null;
          setDropoffLookup("idle");
          setDropoff(value);
          setDropoffPoint(point ?? null);
        }}
        savedPlaces={savedPlaces}
        onSavedPlace={chooseSavedDropoff}
      />

      {dropoffLookup === "locating" ? (
        <p role="status" className="mt-2 text-[12.5px] text-muted">
          Finding that saved destination…
        </p>
      ) : null}
      {dropoffLookup === "unresolved" ? (
        <p role="alert" className="mt-2 text-[12.5px] text-brand-ink">
          We could not find that saved destination. Search for it above and pick a match.
        </p>
      ) : null}
      {tripQuote.status === "error" ? (
        <p role="alert" className="mt-2 text-[12.5px] text-brand-ink">
          {tripQuote.error}
        </p>
      ) : null}

      {pickupPoint && dropoffPoint ? (
        <LiveMap
          from={pickupPoint}
          to={dropoffPoint}
          className="mt-3 h-36 w-full overflow-hidden rounded-[12px] border border-line/80"
        />
      ) : null}

      <section className="mt-6">
        <SectionHeading title="Who is receiving it?" />

        <div className="mt-3 space-y-2.5">
          <Field label="Full name" icon="user">
            <input
              data-field="recipient"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="Who should the courier hand it to?"
              aria-label="Recipient name"
              autoComplete="name"
              className="w-full bg-transparent text-[16px] text-ink placeholder:text-muted focus:outline-none"
            />
          </Field>

          <Field label="Phone number" icon="phone">
            <input
              data-field="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="So the courier can call them"
              aria-label="Recipient phone number"
              autoComplete="tel"
              inputMode="tel"
              type="tel"
              className="w-full bg-transparent text-[16px] text-ink placeholder:text-muted focus:outline-none"
            />
          </Field>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading title="What are you sending?" />

        <ul className="mt-3 space-y-2">
          {parcelTypes.map((item) => {
            const selected = item.id === type.id;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setType(item)}
                  aria-pressed={selected}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-[14px] border p-3 text-left transition",
                    selected
                      ? "border-brand/45 bg-brand-soft/50"
                      : "border-line/90 bg-surface hover:border-line-strong",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-[11px]",
                      selected ? "bg-brand-solid text-white" : "bg-surface-2 text-icon-idle",
                    )}
                    aria-hidden="true"
                  >
                    <Icon name={item.icon} size={19} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-ink">{item.name}</span>
                    <span className="mt-0.5 block truncate text-[12px] text-muted">{item.detail}</span>
                  </span>

                  <span className="shrink-0 text-right">
                    <span className="block text-[14px] font-bold text-ink">
                      {routeReady
                        ? cedis(parcelFareCedis(item.fareFactor, sizeMultiplier, distanceKm, rates))
                        : "--"}
                      {quantity > 1 ? (
                        <span className="text-[11px] font-medium text-muted"> each</span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] text-muted">
                      {routeReady ? `${durationMinutes} min` : "--"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <Field label="Details (optional)" className="mt-3">
          <input
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Books for my sister, handle with care"
            aria-label="Parcel details"
            className="w-full bg-transparent text-[16px] text-ink placeholder:text-muted focus:outline-none"
          />
        </Field>
      </section>

      <section className="mt-6">
        <SectionHeading title="How big is it?" />
        <SegmentedControl
          className="mt-3"
          ariaLabel="Parcel size"
          value={size}
          onChange={setSize}
          options={parcelSizes.map((item) => ({ value: item.id, label: item.label }))}
        />
        <p className="mt-2 text-[12.5px] text-muted">
          {parcelSizes.find((item) => item.id === size)?.detail}
        </p>
      </section>

      <section className="mt-6">
        <SectionHeading title="How many parcels?" />

        <div className="mt-3 flex items-center gap-3">
          <Stepper value={quantity} onChange={setQuantity} min={1} max={MAX_PARCELS} unit="parcel" />
          <p className="text-[13px] text-muted">
            {quantity === 1 ? "1 parcel" : `${quantity} parcels`}
          </p>
        </div>

        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          Each parcel is charged on its own, so the count is what moves the price.
        </p>
      </section>

      <div data-field="schedule" tabIndex={-1}>
        <SchedulePicker className="mt-6" value={schedule} onChange={setSchedule} />
      </div>

      <section className="mt-6">
        <div className="rounded-[16px] border border-line/90 bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-brand-soft text-brand-ink">
                <Icon name="truck" size={18} />
              </span>
              <div>
                <p className="text-[13.5px] font-semibold text-ink">{quote.courier.name}</p>
                <p className="mt-0.5 text-[11.5px] text-muted">{quote.courier.vehicle}</p>
              </div>
            </div>
            <StatusBadge
              tone={schedule.mode === "later" ? "warning" : "success"}
              icon={schedule.mode === "later" ? "calendar" : "clock"}
            >
              {schedule.mode === "later" ? "Scheduled" : routeReady ? `${quote.etaMinutes} min` : "--"}
            </StatusBadge>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line/80 pt-3">
            <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
              <Icon name="route" size={14} className="text-muted-soft" />
              {routeReady
                ? `${distance(distanceKm)} · ${durationMinutes} min`
                : tripQuote.status === "error"
                  ? tripQuote.error
                  : hasAddresses
                    ? "Checking the route and fare…"
                    : "Add pick-up and drop-off"}
            </span>
            <span className="text-right">
              <span className="block text-[15px] font-bold text-ink">
                {routeReady ? cedis(total) : "--"}
              </span>
              {routeReady && quantity > 1 ? (
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {quantity} × {cedis(quote.price)}
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </section>
    </Sheet>
  );
}
