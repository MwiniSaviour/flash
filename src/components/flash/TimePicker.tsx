"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const SELECT =
  "h-11 rounded-[11px] border border-line bg-paper px-2.5 text-[13.5px] text-ink focus:border-brand/50 focus:outline-none";

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));

type Period = "AM" | "PM";

function parseClock(value: string): { hour: string; minute: string; period: Period | "" } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return { hour: "", minute: "", period: "" };

  const hours24 = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours24) ||
    !Number.isInteger(minutes) ||
    hours24 < 0 ||
    hours24 > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return { hour: "", minute: "", period: "" };
  }

  return {
    hour: String(hours24 % 12 === 0 ? 12 : hours24 % 12),
    minute: String(minutes).padStart(2, "0"),
    period: hours24 >= 12 ? "PM" : "AM",
  };
}

function toClock(hour: string, minute: string, period: Period | ""): string {
  if (!hour || minute === "" || !period) return "";
  const hours24 = (Number(hour) % 12) + (period === "PM" ? 12 : 0);
  return `${String(hours24).padStart(2, "0")}:${minute}`;
}

/**
 * A familiar 12-hour clock picker.
 *
 * The public value stays in the database's 24-hour `HH:MM` format; the three
 * selects are only the human-facing view of it.
 */
export function TimePicker({
  value,
  onChange,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  const parsed = parseClock(value);
  const [hour, setHour] = useState(parsed.hour);
  const [minute, setMinute] = useState(parsed.minute);
  const [period, setPeriod] = useState<Period | "">(parsed.period);
  const lastEmitted = useRef<string | null>(null);

  useEffect(() => {
    if (lastEmitted.current === value) return;
    lastEmitted.current = null;
    const next = parseClock(value);
    setHour(next.hour);
    setMinute(next.minute);
    setPeriod(next.period);
  }, [value]);

  function update(nextHour: string, nextMinute: string, nextPeriod: Period | "") {
    const nextValue = toClock(nextHour, nextMinute, nextPeriod);
    lastEmitted.current = nextValue;
    setHour(nextHour);
    setMinute(nextMinute);
    setPeriod(nextPeriod);
    onChange(nextValue);
  }

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <select
        aria-label={`${label} hour`}
        value={hour}
        onChange={(event) => update(event.target.value, minute, period)}
        className={cn(SELECT, "w-[74px]")}
      >
        <option value="">Hour</option>
        {HOURS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <span className="text-[13px] font-semibold text-muted">:</span>
      <select
        aria-label={`${label} minute`}
        value={minute}
        onChange={(event) => update(hour, event.target.value, period)}
        className={cn(SELECT, "w-[74px]")}
      >
        <option value="">Min</option>
        {MINUTES.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label} AM or PM`}
        value={period}
        onChange={(event) => update(hour, minute, event.target.value as Period | "")}
        className={cn(SELECT, "w-[78px]")}
      >
        <option value="">AM/PM</option>
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}
