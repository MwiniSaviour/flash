"use client";

import { Icon } from "@/components/flash/Icon";
import {
  EVENT_TICKET_TYPE_OPTIONS,
  FREE_TICKET_TYPE,
  type EventTicketType,
} from "@/lib/flash/event-options";
import { cn } from "@/lib/utils";

export type TicketTierDraft = {
  id: string;
  type: EventTicketType;
  price: string;
  available: string;
};

export type TicketTypesValue = {
  freeEvent: boolean;
  tiers: TicketTierDraft[];
};

let draftCounter = 0;

function draftId(): string {
  draftCounter += 1;
  return `tier-draft-${draftCounter}`;
}

export function createTicketTypesValue(): TicketTypesValue {
  return {
    freeEvent: true,
    tiers: [
      {
        id: draftId(),
        type: "General Admission",
        price: "",
        available: "",
      },
    ],
  };
}

const INPUT =
  "h-11 w-full rounded-[11px] border border-line bg-paper px-3 text-[13.5px] text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none disabled:opacity-60";

/**
 * Ticket types for a new event.
 *
 * Each type is picked from a short list rather than typed freely, so the
 * public ticket page stays consistent. A promoter can sell several types at
 * once, price each one separately, or make the whole event free.
 */
export function TicketTypesEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: TicketTypesValue;
  onChange: (value: TicketTypesValue) => void;
}) {
  const used = new Set(value.tiers.map((tier) => tier.type));
  const addable = EVENT_TICKET_TYPE_OPTIONS.find((option) => !used.has(option.value));

  const updateTier = (id: string, patch: Partial<TicketTierDraft>) =>
    onChange({
      ...value,
      tiers: value.tiers.map((tier) => (tier.id === id ? { ...tier, ...patch } : tier)),
    });

  const addTier = () => {
    if (!addable) return;
    onChange({
      ...value,
      tiers: [
        ...value.tiers,
        { id: draftId(), type: addable.value, price: "", available: "" },
      ],
    });
  };

  const removeTier = (id: string) =>
    onChange({
      ...value,
      tiers: value.tiers.filter((tier) => tier.id !== id),
    });

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[12px] font-semibold text-muted">{label}</span>
        <span className="text-[11.5px] text-muted-soft">Add one or more</span>
      </div>

      <label className="flex items-center gap-2.5 rounded-[12px] border border-line bg-paper px-3 py-2.5">
        <input
          type="checkbox"
          aria-label="This is a free event"
          checked={value.freeEvent}
          onChange={(event) => onChange({ ...value, freeEvent: event.target.checked })}
          className="h-4 w-4 accent-brand-solid"
        />
        <span className="text-[13px] font-semibold text-ink">This is a free event</span>
        <span className="ml-auto text-[11.5px] text-muted">All ticket types free</span>
      </label>

      <div className="mt-2.5 space-y-2.5">
        {value.tiers.map((tier, index) => {
          const isFree = value.freeEvent || tier.type === FREE_TICKET_TYPE;

          return (
            <div
              key={tier.id}
              className="rounded-[12px] border border-line bg-surface p-3"
            >
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Ticket type ${index + 1}`}
                  value={tier.type}
                  onChange={(event) =>
                    updateTier(tier.id, { type: event.target.value as EventTicketType })
                  }
                  className={cn(INPUT, "flex-1")}
                >
                  {EVENT_TICKET_TYPE_OPTIONS.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                      disabled={used.has(option.value) && option.value !== tier.type}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
                {value.tiers.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove ${tier.type}`}
                    onClick={() => removeTier(tier.id)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-[11px] border border-line bg-surface text-muted transition hover:border-line-strong hover:text-ink"
                  >
                    <Icon name="close" size={15} />
                  </button>
                ) : null}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-[11.5px] font-semibold text-muted">
                    Price (GHC)
                  </span>
                  {isFree ? (
                    <div className="flex h-11 items-center rounded-[11px] border border-line bg-paper px-3 text-[13.5px] font-semibold text-ink">
                      Free
                    </div>
                  ) : (
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`Price for ${tier.type}`}
                      placeholder="0"
                      value={tier.price}
                      onChange={(event) => updateTier(tier.id, { price: event.target.value })}
                      className={INPUT}
                    />
                  )}
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11.5px] font-semibold text-muted">
                    Tickets available
                  </span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`Tickets available for ${tier.type}`}
                    placeholder="Unlimited"
                    value={tier.available}
                    onChange={(event) => updateTier(tier.id, { available: event.target.value })}
                    className={INPUT}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {addable ? (
        <button
          type="button"
          onClick={addTier}
          className="mt-2.5 inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink transition hover:border-line-strong"
        >
          <Icon name="plus" size={14} />
          Add ticket type
        </button>
      ) : (
        <p className="mt-2.5 text-[11.5px] text-muted-soft">All ticket types added.</p>
      )}
    </div>
  );
}
