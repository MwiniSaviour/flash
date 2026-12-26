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
  { type: "textarea", name: "description", label: "Description", optional: true },
  { type: "text", name: "venue", label: "Venue" },
  { type: "text", name: "neighbourhood", label: "Neighbourhood", optional: true },
  { type: "text", name: "city", label: "City" },
  { type: "date", name: "date", label: "Date" },
  { type: "time", name: "startTime", label: "Starts" },
  { type: "time", name: "endTime", label: "Ends" },
  {
    type: "multiselect",
    name: "categories",
    label: "Categories",
    options: EVENT_CATEGORIES,
  },
  { type: "image", name: "imageSrc", label: "Poster", uploadKind: "poster" },
  { type: "text", name: "imageAlt", label: "Photo description", optional: true },
];

export const NEW_EVENT_FIELDS: DrawerField[] = [
  ...EVENT_DETAIL_FIELDS,
  { type: "ticketTiers", name: "ticketTypes", label: "Ticket types" },
];

export function newEventInitial(): DrawerValues {
  return {
    title: "",
    subtitle: "",
    description: "",
    venue: "",
    neighbourhood: "",
    city: "",
    date: "",
    startTime: "",
    endTime: "",
    categories: [],
    imageSrc: "",
    imageAlt: "",
    ticketTypes: createTicketTypesValue(),
  };
}

export function eventDetailInitial(event: Event, userId: string): DrawerValues {
  const photo = sellerFormImage(event.image.src, userId);
  return {
    ...(event.id ? { id: event.id } : {}),
    title: event.title,
    subtitle: event.subtitle,
    description: event.description ?? "",
    venue: event.venue,
    neighbourhood: event.neighbourhood,
    city: event.city,
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    categories: event.categories,
    imageSrc: photo,
    imageAlt: photo ? event.image.alt : "",
  };
}

export type EventDetailInput = {
  title: string;
  subtitle: string;
  description: string;
  venue: string;
  neighbourhood: string;
  city: string;
  date: string;
  startTime: string;
  endTime: string;
  categories: string[];
  imageSrc: string;
  imageAlt: string;
};

export function eventDetailInput(values: DrawerValues): EventDetailInput {
  return {
    title: String(values.title ?? ""),
    subtitle: String(values.subtitle ?? ""),
    description: String(values.description ?? "").trim(),
    venue: String(values.venue ?? ""),
    neighbourhood: String(values.neighbourhood ?? ""),
    city: String(values.city ?? ""),
    date: String(values.date ?? ""),
    startTime: String(values.startTime ?? ""),
    endTime: String(values.endTime ?? ""),
    categories: Array.isArray(values.categories)
      ? (values.categories as string[])
      : [],
    imageSrc: String(values.imageSrc ?? ""),
    imageAlt: String(values.imageAlt ?? ""),
  };
}

export type EventTierInput = {
  type: string;
  name: string;
  price: number;
  available: number;
};

export function eventTiersInput(ticketTypes: TicketTypesValue): EventTierInput[] {
  return ticketTypes.tiers.map((tier) => {
    const free = ticketTypes.freeEvent || tier.type === FREE_TICKET_TYPE;
    return {
      type: tier.type,
      name: tier.type,
      price: free ? 0 : tier.price === "" ? Number.NaN : Number(tier.price),
      available: tier.available === "" ? Number.NaN : Number(tier.available),
    };
  });
}
