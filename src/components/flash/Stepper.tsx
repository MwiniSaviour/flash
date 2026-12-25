"use client";

import { useState } from "react";

import { Icon } from "@/components/flash/Icon";
import { cn } from "@/lib/utils";

/**
 * A count, one step at a time.
 *
 * The same − n + pill the dish page counts with, lifted into the design system
 * so a party size and a parcel count are counted the same way. Large parties
 * can also type the number directly when stepping one at a time is impractical.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 6,
  /** What one step counts, for the button labels — "passenger", "parcel". */
  unit,
  editable = false,
  inputLabel,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  unit: string;
  editable?: boolean;
  inputLabel?: string;
  className?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  function clamp(next: number) {
    return Math.min(max, Math.max(min, Math.floor(next) || min));
  }

  function typeValue(raw: string) {
    const digits = raw.replace(/\D/g, "");
    setDraft(digits);
    if (digits === "") return;
    onChange(clamp(Number(digits)));
  }

  return (
    <div
      className={cn(
        "flex h-[52px] w-fit items-center gap-1 rounded-full border border-line bg-surface px-1",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`One fewer ${unit}`}
        className="grid h-11 w-11 place-items-center rounded-full text-ink transition active:scale-95 disabled:opacity-35"
      >
        <Icon name="minus" size={16} />
      </button>

      {editable ? (
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={focused ? draft : String(value)}
          onFocus={() => {
            setFocused(true);
            setDraft(String(value));
          }}
          onChange={(event) => typeValue(event.target.value)}
          onBlur={() => {
            setFocused(false);
            setDraft("");
          }}
          aria-label={inputLabel ?? `Number of ${unit}s`}
          className="h-11 w-12 appearance-none bg-transparent text-center text-[16px] font-bold text-ink focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      ) : (
        <span aria-live="polite" className="w-9 text-center text-[16px] font-bold text-ink">
          {value}
        </span>
      )}

      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`One more ${unit}`}
        className="grid h-11 w-11 place-items-center rounded-full text-ink transition active:scale-95 disabled:opacity-35"
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
