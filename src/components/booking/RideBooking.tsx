"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import { SignInGate } from "@/components/auth/SignInGate";
import { Icon } from "@/components/flash/Icon";
import { PaymentMethods, PaymentNote, type PaymentMethodId } from "@/components/flash/PaymentMethods";
import { useToast } from "@/components/flash/ToastProvider";
import { LocationFields } from "@/components/flash/LocationFields";
import { LiveMap } from "@/components/flash/LiveMap";
import type { Schedule } from "@/components/flash/SchedulePicker";
import { SchedulePicker, scheduleInstant, scheduleLabel } from "@/components/flash/SchedulePicker";
import { Sheet } from "@/components/flash/Sheet";
import { Stepper } from "@/components/flash/Stepper";
import { Field, SectionHeading, StatusBadge } from "@/components/flash/ui";
import { requestRide } from "@/lib/flash/actions";
import { payWithIntent } from "@/lib/payments/inline";
import {
  DEFAULT_RIDE_CLASS_ID,
  MAX_PASSENGERS,
  cheapestRideForParty,
  defaultRideClass,
} from "@/lib/flash/data/rides";
import { cedis, distance } from "@/lib/flash/format";
import type { GeoPoint } from "@/lib/flash/geo";
import { searchPlaces } from "@/lib/flash/places";
import { rideFareCedis, type TransportRates } from "@/lib/flash/pricing";
import { rideClassImage } from "@/lib/flash/ride-class-images";

import type { RideClass, RideQuote, SavedPlace } from "@/lib/flash/types";
import { cn } from "@/lib/utils";

import { useTripQuote } from "./useTripQuote";

/**
 * Book a ride.
 *
 * The sheet asks the four questions a ride needs — where you start, where you
 * end, how many of you are going, and which ride — and quotes from the answer.
 * It is the same form the Ride screen used to carry, moved into a sheet so
 * booking never costs the customer the screen they came from.
 */
export function RideBooking({
  quote,
  suggestedDestinations,
  rates,
  initialDropoff,
  onClose,
}: {
  quote: RideQuote;
  suggestedDestinations: SavedPlace[];
  rates: TransportRates;
  initialDropoff?: string;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<RideClass>(
    () => defaultRideClass(quote.classes) ?? quote.classes[0],
  );
  const [passengers, setPassengers] = useState(1);
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState(initialDropoff ?? "");
  const [pickupPoint, setPickupPoint] = useState<GeoPoint | null>(null);
  const [dropoffPoint, setDropoffPoint] = useState<GeoPoint | null>(null);
  const [dropoffLookup, setDropoffLookup] = useState<"idle" | "locating" | "unresolved">("idle");
  const lookupAbort = useRef<AbortController | null>(null);
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<PaymentMethodId>("momo");
  const [schedule, setSchedule] = useState<Schedule>({ mode: "now" });
  const [reference, setReference] = useState<{ value: string; demo: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const [isPending, startTransition] = useTransition();
  const notify = useToast();

  const tripQuote = useTripQuote(pickup, dropoff);
  const hasAddresses = Boolean(pickup.trim() && dropoff.trim());
  const routeReady = tripQuote.status === "ready";
  const distanceKm = routeReady ? tripQuote.distanceKm : 0;
  const durationMinutes = routeReady ? tripQuote.durationMinutes : 0;
  const fareFor = (item: RideClass, partySize = passengers) =>
    rideFareCedis(item.id, distanceKm, rates, partySize);

  // The biggest party the classes can carry, capped by the product limit.
  const maxPassengers = Math.min(
    MAX_PASSENGERS,
    quote.classes.reduce((most, item) => Math.max(most, item.seats), 1),
  );

  /**
   * A party that outgrows the booked ride moves up to the cheapest ride that
   * takes everyone. The total is the per-passenger fare for the party.
   */
  function setPartySize(next: number) {
    const size = Math.min(maxPassengers, Math.max(1, Math.floor(next) || 1));
    setPassengers(size);

    setSelected(
      (current) =>
        (current.seats >= size
          ? current
          : cheapestRideForParty(quote.classes, size, (item) => fareFor(item, size))) ??
        current,
    );
  }

  /**
   * A frequent destination is stored as text, not coordinates. Resolve it
   * before quoting so tapping one behaves like picking a search result.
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

  function request() {
    setSearching(true);

    startTransition(async () => {
      const result = await requestRide({
        rideClass: selected.id,
        passengers,
        pickup,
        dropoff,
        pickupPoint: pickupPoint ?? undefined,
        dropoffPoint: dropoffPoint ?? undefined,
        distanceKm,
        durationMinutes,
        phone,
        scheduledFor: scheduleInstant(schedule),
        paymentMethod: method === "cash" ? "pod" : method,
      });

      if (!result.ok) {
        notify(result.error);
        setSearching(false);
        return;
      }

      const complete = () => {
        setReference({ value: result.data.reference, demo: result.data.demo });
      };

      if (result.data.checkout) {
        await payWithIntent(result.data.checkout, complete);
        return;
      }

      complete();
    });
  }

  useEffect(() => {
    const text = initialDropoff?.trim();
    if (!text) return;

    lookupAbort.current?.abort();
    const controller = new AbortController();
    lookupAbort.current = controller;
    void searchPlaces(text, controller.signal).then((results) => {
      if (controller.signal.aborted) return;
      const match = results[0];
      if (match) {
        setDropoffPoint({ lat: match.lat, lng: match.lng });
      } else {
        setDropoffLookup("unresolved");
      }
    });

    return () => {
      controller.abort();
      if (lookupAbort.current === controller) lookupAbort.current = null;
    };
  }, [initialDropoff]);

  useEffect(() => () => lookupAbort.current?.abort(), []);

  // The rider is being looked for — then the booking is confirmed.
  useEffect(() => {
    if (!searching || reference) return;
    const timer = setTimeout(() => setSearching(false), 2200);
    return () => clearTimeout(timer);
  }, [searching, reference]);

  if (reference) {
    const scheduled = schedule.mode === "later";

    return (
      <Sheet title="Book a ride" onClose={onClose}>
        <div className="rounded-[20px] border border-line/90 bg-surface p-5 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success-ink">
            <Icon name={scheduled ? "calendar" : "check"} size={28} />
          </span>
          <h3 className="mt-4 text-[21px] font-bold tracking-[-0.02em] text-ink">
            {scheduled ? "Ride scheduled" : `${selected.name} is on the way`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[34ch] text-[13.5px] leading-relaxed text-muted">
            {scheduled
              ? `Your ${selected.name.toLowerCase()} is booked for ${scheduleLabel(schedule)}. It is on the Track tab as Scheduled until the pick-up window opens.`
              : `We are looking for a rider near ${pickup}. Track the ride from the Track tab once it is assigned.`}
          </p>

          <div className="mt-4 rounded-[14px] bg-surface-2/70 px-4 py-3 text-left">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Pick-up
            </p>
            <p className="mt-1 text-[14px] font-semibold text-ink">{pickup}</p>
            <p className="mt-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Drop-off
            </p>
            <p className="mt-1 text-[14px] font-semibold text-ink">{dropoff}</p>
            <p className="mt-2 text-[12px] text-muted">
              {distance(distanceKm)} · about {durationMinutes} min
            </p>
            {pickupPoint && dropoffPoint ? (
              <LiveMap from={pickupPoint} to={dropoffPoint} className="mt-3 h-40 w-full rounded-[12px]" />
            ) : null}
            <p className="mt-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Party
            </p>
            <p className="mt-1 text-[14px] font-semibold text-ink">
              {passengers === 1 ? "1 passenger" : `${passengers} passengers`} · {selected.name}
            </p>
            {scheduled ? (
              <>
                <p className="mt-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                  When
                </p>
                <p className="mt-1 text-[14px] font-semibold text-ink">{scheduleLabel(schedule)}</p>
              </>
            ) : null}
            <p className="mt-3 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              Booking reference
            </p>
            <p className="mt-1 font-mono text-[18px] font-bold tracking-[0.06em] text-ink">
              {reference.value}
            </p>
          </div>

          {reference.demo ? (
            <p className="mt-2 text-[12px] text-muted-soft">
              Paid with Paystack. This ride cannot be saved to your account until a database is connected.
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
      title="Book a ride"
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11.5px] text-muted">
              {selected.name} · {passengers === 1 ? "1 passenger" : `${passengers} passengers`}
            </p>
            <p className="text-[17px] font-bold tracking-[-0.02em] text-ink">
              {routeReady ? cedis(fareFor(selected)) : "--"}
            </p>
          </div>
          <SignInGate
            label="Sign in to book"
            className="ml-auto inline-flex h-[48px] flex-1 items-center justify-center rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover"
          >
            <button
              type="button"
              onClick={request}
              disabled={!routeReady || searching || isPending}
              className="ml-auto inline-flex h-[48px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover active:bg-brand-solid-pressed disabled:opacity-80"
            >
              {!hasAddresses
                ? "Add pick-up & drop-off"
                : tripQuote.status === "loading"
                  ? "Checking fare"
                  : tripQuote.status === "error"
                    ? "Route unavailable"
                    : searching || isPending
                      ? "Finding a rider."
                      : `Request ${selected.name}`}
              {searching || isPending ? (
                <Icon name="timer" size={16} />
              ) : (
                <Icon name="arrow-right" size={16} />
              )}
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
        savedPlaces={suggestedDestinations}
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

      {pickupPoint && dropoffPoint ? (
        <LiveMap
          from={pickupPoint}
          to={dropoffPoint}
          className="mt-3 h-36 w-full overflow-hidden rounded-[12px] border border-line/80"
        />
      ) : null}

      <section className="mt-6">
        <SectionHeading title="How can the rider reach you?" />
        <Field label="Phone number" icon="phone" className="mt-3">
          <input
            data-field="phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="So the rider can call you"
            aria-label="Phone number"
            autoComplete="tel"
            inputMode="tel"
            type="tel"
            className="w-full bg-transparent text-[16px] text-ink placeholder:text-muted focus:outline-none"
          />
        </Field>
      </section>

      <section className="mt-6">
        <SectionHeading title="How many of you?" />

        <div className="mt-3 flex items-center gap-3">
          <Stepper
            value={passengers}
            onChange={setPartySize}
            min={1}
            max={maxPassengers}
            unit="passenger"
            editable
            inputLabel="Number of passengers"
          />
          <p className="text-[13px] text-muted">
            {passengers === 1 ? "1 passenger" : `${passengers} passengers`}
          </p>
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          Type the number or use − and +. The fare is charged per passenger, so the total
          updates with your party. We book the cheapest ride that fits everyone.
        </p>
      </section>

      <section className="mt-6">
        <SectionHeading title="Choose a ride" />

        <div className="mt-2 flex items-center gap-2 text-[12.5px] text-muted">
          <Icon name="route" size={15} className="text-muted-soft" />
          {routeReady
            ? `${distance(distanceKm)} · about ${durationMinutes} minutes · fare includes the distance`
            : tripQuote.status === "error"
              ? tripQuote.error
              : hasAddresses
                ? "Checking the route and fare…"
                : "Add a pick-up and drop-off to see the fare"}
        </div>

        <ul className="mt-3 space-y-2.5">
          {quote.classes.map((item) => {
            const isSelected = item.id === selected.id;
            const fits = item.seats >= passengers;
            const image = rideClassImage(item.id);

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelected(item)}
                  disabled={!fits}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-[14px] border p-3 text-left transition",
                    !fits
                      ? "cursor-not-allowed border-line/90 bg-surface/60 opacity-55"
                      : isSelected
                        ? "border-brand/45 bg-brand-soft/50"
                        : "border-line/90 bg-surface hover:border-line-strong",
                  )}
                >
                  <span className="h-12 w-16 shrink-0 overflow-hidden rounded-[10px] bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.src}
                      alt={image.alt}
                      width={64}
                      height={48}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[14.5px] font-semibold text-ink">{item.name}</span>
                      <StatusBadge tone="neutral" icon="user">
                        Up to {item.seats}
                      </StatusBadge>
                      {item.id === DEFAULT_RIDE_CLASS_ID ? (
                        <StatusBadge tone="brand" icon="check">
                          Default
                        </StatusBadge>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-muted">
                      {fits ? item.description : `Not enough seats for ${passengers}`}
                    </span>
                    {fits ? (
                      <span className="mt-1 block text-[11.5px] font-medium text-brand-ink">
                        {item.perk}
                      </span>
                    ) : null}
                  </span>

                  <span className="shrink-0 text-right">
                    <span className="block text-[15px] font-bold tracking-[-0.01em] text-ink">
                      {routeReady ? cedis(fareFor(item)) : "--"}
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
      </section>

      <div data-field="schedule" tabIndex={-1}>
        <SchedulePicker className="mt-6" value={schedule} onChange={setSchedule} />
      </div>
    </Sheet>
  );
}
