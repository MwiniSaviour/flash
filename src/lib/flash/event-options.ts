import type { EventCategory } from "./types";

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  "Music",
  "Comedy",
  "Festival",
  "Food & Drink",
  "Sports",
  "Wellness",
  "Party",
  "Live Show",
];

export const EVENT_TICKET_TYPE_OPTIONS = [
  { value: "General Admission", label: "General admission" },
  { value: "VIP / Premium", label: "VIP / Premium" },
  { value: "Free entry", label: "Free entry" },
] as const;

export type EventTicketType = (typeof EVENT_TICKET_TYPE_OPTIONS)[number]["value"];

export const FREE_TICKET_TYPE: EventTicketType = "Free entry";

export function isEventCategory(value: string): value is EventCategory {
  return EVENT_CATEGORIES.includes(value as EventCategory);
}

export function isEventTicketType(value: string): value is EventTicketType {
  return EVENT_TICKET_TYPE_OPTIONS.some((option) => option.value === value);
}
