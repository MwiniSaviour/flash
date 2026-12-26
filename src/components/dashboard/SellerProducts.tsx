"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { DataTable, TableButton, type TableRow } from "@/components/dashboard/DataTable";
import { RecordDrawer, type DrawerField, type DrawerValues } from "@/components/dashboard/RecordDrawer";
import type { ConsoleKind } from "@/lib/flash/console";
import { EVENT_CATEGORIES } from "@/lib/flash/event-options";
import { cedis, relativeDay } from "@/lib/flash/format";
import {
  saveProduct,
  unlistEvent,
  type ProductKind,
  type ProductValues,
} from "@/lib/flash/product-actions";
import type { Event, Restaurant } from "@/lib/flash/types";
import { sellerFormImage } from "@/lib/media/seller-images";
import { cn } from "@/lib/utils";

/**
 * One place for a seller to manage what they sell.
 *
 * The table and the drawer are shared console primitives; this screen only
 * supplies the product fields and the rows the signed-in seller owns.
 */

const eventFields: DrawerField[] = [
  { type: "text", name: "title", label: "Event title" },
  { type: "text", name: "subtitle", label: "Short description", optional: true },
  { type: "textarea", name: "description", label: "Description", optional: true },
  { type: "text", name: "venue", label: "Venue" },
  { type: "text", name: "neighbourhood", label: "Area", optional: true },
  { type: "text", name: "city", label: "City" },
  { type: "date", name: "event_date", label: "Date" },
  { type: "time", name: "start_time", label: "Starts" },
  { type: "time", name: "end_time", label: "Ends" },
  { type: "number", name: "price_from", label: "Price from (GHC)" },
  { type: "number", name: "capacity", label: "Capacity" },
  { type: "multiselect", name: "categories", label: "Categories", options: EVENT_CATEGORIES },
  { type: "image", name: "image_src", label: "Cover image", uploadKind: "poster" },
  { type: "text", name: "image_alt", label: "Image description", optional: true },
];

const restaurantFields: DrawerField[] = [
  { type: "text", name: "name", label: "Kitchen name" },
  { type: "text", name: "tagline", label: "Short line" },
  { type: "text", name: "cuisine", label: "Cuisine" },
  { type: "text", name: "neighbourhood", label: "Area" },
  { type: "text", name: "city", label: "City" },
  { type: "number", name: "delivery_fee", label: "Delivery fee (GHC)" },
  { type: "number", name: "eta_minutes", label: "Delivery time (min)" },
  { type: "number", name: "distance_km", label: "Distance (km)" },
  { type: "image", name: "image_src", label: "Cover image", uploadKind: "cover" },
  { type: "text", name: "image_alt", label: "Image description" },
];

function eventInitial(event: Event | undefined, userId: string): DrawerValues {
  const photo = sellerFormImage(event?.image.src, userId);
  return {
    ...(event?.id ? { id: event.id } : {}),
    title: event?.title ?? "",
    subtitle: event?.subtitle ?? "",
    description: event?.description ?? "",
    venue: event?.venue ?? "",
    neighbourhood: event?.neighbourhood ?? "",
    city: event?.city ?? "",
    event_date: event?.date ?? "",
    start_time: event?.startTime ?? "",
    end_time: event?.endTime ?? "",
    price_from: event?.priceFrom ?? 0,
    capacity: event?.capacity ?? 0,
    categories: event?.categories ?? [],
    image_src: photo,
    image_alt: photo ? (event?.image.alt ?? "") : "",
    trending: event?.trending ? 1 : 0,
    live: event?.live ? 1 : 0,
  };
}

function restaurantInitial(restaurant: Restaurant | undefined, userId: string): DrawerValues {
  const photo = sellerFormImage(restaurant?.image.src, userId);
  return {
    ...(restaurant?.id ? { id: restaurant.id } : {}),
    name: restaurant?.name ?? "",
    tagline: restaurant?.tagline ?? "",
    cuisine: restaurant?.cuisine ?? "",
    neighbourhood: restaurant?.neighbourhood ?? "",
    city: restaurant?.city ?? "",
    delivery_fee: restaurant?.deliveryFee ?? 0,
    eta_minutes: restaurant?.etaMinutes ?? 0,
    distance_km: restaurant?.distanceKm ?? 0,
    image_src: photo,
    image_alt: photo ? (restaurant?.image.alt ?? "") : "",
  };
}

function productValues(values: DrawerValues): ProductValues {
  const result: ProductValues = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string" || typeof value === "number") {
      result[key] = value;
    } else if (Array.isArray(value)) {
      result[key] = value.join(", ");
    }
  }
  return result;
}

const PRODUCT_TABS: Array<{ kind: ProductKind; owned: ConsoleKind; label: string }> = [
  { kind: "event", owned: "events", label: "Events" },
  { kind: "restaurant", owned: "restaurant", label: "Kitchens" },
];

export function SellerProducts({
  userId,
  events,
  restaurants,
  kinds,
}: {
  userId: string;
  events: Event[];
  restaurants: Restaurant[];
  kinds: ConsoleKind[];
}) {
  const router = useRouter();
  const tabs = PRODUCT_TABS.filter((tab) => kinds.includes(tab.owned));
  const [selectedKind, setSelectedKind] = useState<ProductKind>(tabs[0]?.kind ?? "event");
  const [editing, setEditing] = useState<DrawerValues | null>(null);
  const [error, setError] = useState("");
  const kind = tabs.some((tab) => tab.kind === selectedKind)
    ? selectedKind
    : (tabs[0]?.kind ?? "event");

  const rows: TableRow[] =
    kind === "event"
      ? events.map((event) => ({
            id: event.id,
            search: `${event.title} ${event.venue} ${event.city}`,
            filterValue: event.city,
            export: [event.title, event.city, event.date, event.priceFrom],
            cells: [
              <span key="title" className="block text-[14px] font-semibold text-ink">{event.title}</span>,
              <span key="city" className="text-[12.5px] text-muted">{event.city}</span>,
              <span key="when" className="text-[12.5px] text-muted">{relativeDay(event.date)}</span>,
              <span key="price" className="text-[12.5px] text-ink">{cedis(event.priceFrom)}</span>,
            ],
            actions: (
              <div className="space-y-1.5">
                <TableButton tone="primary" onClick={() => setEditing(eventInitial(event, userId))}>Edit</TableButton>
                <TableButton
                  onClick={() => {
                    void unlistEvent({ eventId: event.id }).then((result) => {
                      if (!result.ok) {
                        setError(result.error);
                        return;
                      }
                      setError("");
                      router.refresh();
                    });
                  }}
                >
                  Unlist
                </TableButton>
              </div>
            ),
          }))
        : restaurants.map((restaurant) => ({
            id: restaurant.id,
            search: `${restaurant.name} ${restaurant.cuisine} ${restaurant.neighbourhood} ${restaurant.city}`,
            filterValue: restaurant.city,
            export: [restaurant.name, restaurant.cuisine, restaurant.neighbourhood, restaurant.city, restaurant.deliveryFee],
            cells: [
              <span key="name" className="block text-[14px] font-semibold text-ink">{restaurant.name}</span>,
              <span key="cuisine" className="text-[12.5px] text-muted">{restaurant.cuisine}</span>,
              <span key="area" className="text-[12.5px] text-muted">
                {restaurant.neighbourhood}
                {restaurant.city ? `, ${restaurant.city}` : ""}
              </span>,
              <span key="fee" className="text-[12.5px] text-ink">{cedis(restaurant.deliveryFee)}</span>,
            ],
            actions: (
              <TableButton tone="primary" onClick={() => setEditing(restaurantInitial(restaurant, userId))}>Edit</TableButton>
            ),
          }));

  return (
    <div className="pb-5">
      <div className="mt-4 flex gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            onClick={() => {
              setSelectedKind(tab.kind);
              setError("");
            }}
            className={cn(
              "h-11 rounded-full px-4 text-[13px] font-semibold transition sm:h-9",
              kind === tab.kind ? "bg-brand-solid text-white" : "border border-line bg-surface text-muted",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-[12px] border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4">
        <DataTable
          title={kind === "event" ? "Your events" : "Your kitchens"}
          columns={[
            { label: "Product" },
            { label: kind === "event" ? "City" : "Cuisine" },
            { label: "Area" },
            { label: "Price" },
          ]}
          rows={rows}
          empty="Nothing here yet. Add your first product."
          action={
            <TableButton
              tone="primary"
              onClick={() =>
                setEditing(
                  kind === "event"
                    ? eventInitial(undefined, userId)
                    : restaurantInitial(undefined, userId),
                )
              }
            >
              Add {kind === "event" ? "event" : "kitchen"}
            </TableButton>
          }
        />
      </div>

      {editing ? (
        <RecordDrawer
          userId={userId}
          title={editing.id ? "Edit product" : "New product"}
          fields={kind === "event" ? eventFields : restaurantFields}
          initial={editing}
          onSave={async (values) => {
            const result = await saveProduct(kind, productValues(values));
            if (result.ok) router.refresh();
            return result;
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
