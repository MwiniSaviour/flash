import { EVENT_CATEGORIES, FREE_TICKET_TYPE } from "@/lib/flash/event-options";
import type { Event } from "@/lib/flash/types";
import { sellerFormImage } from "@/lib/media/seller-images";

import type { DrawerField, DrawerValues } from "./RecordDrawer";
import { createTicketTypesValue, type TicketTypesValue } from "./TicketTypesEditor";

/**
 * Event fields shared by the events console and the legacy products screen.
 *
 * Keeping one definition means both screens validate and post the same shape
 * through `publishEvent` / `updateEvent`, including ticket types.
 */

export const EVENT_DETAIL_FIELDS: DrawerField[] = [
  { type: "text", name: "title", label: "Event name" },
  {
    type: "text",
    name: "subtitle",
    label: "Short description",
    placeholder: "A line that appears above the tickets",
    optional: true,
  },
  { type: "text", name: "venue", label: "Venue" },
  { type: "text", name: "neighbourhood", label: "Neighbourhood", optional: true },
  { type: "text", name: "city", label: "City" },
  { type: "datetime", name: "startsAt", label: "Starts" },
  { type: "datetime", name: "endsAt", label: "Ends" },
  {
    type: "select",
    name: "category",
    label: "Category",
    options: EVENT_CATEGORIES,
    placeholder: "Choose a category",
  },
  { type: "image", name: "imageSrc", label: "Poster", uploadKind: "poster" },
  { type: "text", name: "imageAlt", label: "Photo description", optional: true },
];

export const NEW_EVENT_FIELDS: DrawerField[] = [
  ...EVENT_DETAIL_FIELDS,
  { type: "ticketTiers", name: "ticketTypes", label: "Ticket types" },
];

function toDateTimeLocal(date: string, time: string): string {
  return date && time ? `${date}T${time.slice(0, 5)}` : "";
}

function splitDateTimeLocal(value: unknown): { date: string; time: string } {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(String(value ?? ""));
  return match ? { date: match[1], time: match[2] } : { date: "", time: "" };
}

export function newEventInitial(): DrawerValues {
  return {
    title: "",
    subtitle: "",
    venue: "",
    neighbourhood: "",
    city: "",
    startsAt: "",
    endsAt: "",
    category: "",
    originalCategory: "",
    otherCategories: [],
    imageSrc: "",
    imageAlt: "",
    ticketTypes: createTicketTypesValue(),
  };
}

export function eventDetailInitial(event: Event, userId: string): DrawerValues {
  const photo = sellerFormImage(event.image.src, userId);
  const category = event.categories[0] ?? "";
  return {
    ...(event.id ? { id: event.id } : {}),
    title: event.title,
    subtitle: event.subtitle,
    venue: event.venue,
    neighbourhood: event.neighbourhood,
    city: event.city,
    startsAt: toDateTimeLocal(event.date, event.startTime),
    endsAt: toDateTimeLocal(event.endDate ?? event.date, event.endTime),
    category,
    originalCategory: category,
    otherCategories: event.categories.slice(1),
    imageSrc: photo,
    imageAlt: photo ? event.image.alt : "",
  };
}

export type EventDetailInput = {
  title: string;
  subtitle: string;
  venue: string;
  neighbourhood: string;
  city: string;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  categories: string[];
  imageSrc: string;
  imageAlt: string;
};

export function eventDetailInput(values: DrawerValues): EventDetailInput {
  const starts = splitDateTimeLocal(values.startsAt);
  const ends = splitDateTimeLocal(values.endsAt);
  const category = String(values.category ?? "").trim();
  const originalCategory = String(values.originalCategory ?? "");
  const otherCategories = Array.isArray(values.otherCategories)
    ? (values.otherCategories as string[])
    : [];
  const categories = category
    ? [
        category,
        ...(category === originalCategory
          ? otherCategories.filter((item) => item !== category)
          : []),
      ]
    : [];

  return {
    title: String(values.title ?? ""),
    subtitle: String(values.subtitle ?? ""),
    venue: String(values.venue ?? ""),
    neighbourhood: String(values.neighbourhood ?? ""),
    city: String(values.city ?? ""),
    date: starts.date,
    endDate: ends.date,
    startTime: starts.time,
    endTime: ends.time,
    categories,
    imageSrc: String(values.imageSrc ?? ""),
    imageAlt: String(values.imageAlt ?? ""),
  };
}

export type EventTierInput = {
  type: string;
  name: string;
  price: number;
  available: number | null;
};

export function eventTiersInput(ticketTypes: TicketTypesValue): EventTierInput[] {
  return ticketTypes.tiers.map((tier) => {
    const free = ticketTypes.freeEvent || tier.type === FREE_TICKET_TYPE;
    const available = tier.available.trim();
    return {
      type: tier.type,
      name: tier.type,
      price: free ? 0 : tier.price === "" ? Number.NaN : Number(tier.price),
      available: available === "" ? null : Number(available),
    };
  });
}
