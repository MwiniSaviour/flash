"use client";

import Link from "next/link";

import { Icon } from "@/components/flash/Icon";
import { Tag } from "@/components/flash/ui";
import type { MenuItem } from "@/lib/flash/types";
import { cn } from "@/lib/utils";
import { deliverySrcSet, deliveryUrl } from "@/lib/media/url";

/**
 * The quick quantity control for a dish.
 *
 * It sits over the photograph in the card and beside the row in the full menu,
 * so the same − n + gesture works wherever a dish is added.
 */
export function MenuQuantityStepper({
  itemName,
  quantity,
  onDecrement,
  onIncrement,
  className,
}: {
  itemName: string;
  quantity: number;
  onDecrement: () => void;
  onIncrement: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-10 items-center justify-between rounded-full bg-brand-solid px-1 text-white shadow-[0_3px_10px_rgb(20_18_15/0.24)]",
        className,
      )}
    >
      <button
        type="button"
        onClick={onDecrement}
        aria-label={`Remove one ${itemName}`}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-90"
      >
        <Icon name="minus" size={16} />
      </button>
      <span
        aria-live="polite"
        className="min-w-5 flex-1 text-center text-[13.5px] font-bold tabular-nums"
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrement}
        aria-label={`Add one more ${itemName}`}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition active:scale-90"
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

/**
 * The dish card.
 *
 * The photograph and the price are what the customer decides on, so they sit
 * on the photograph; the name and the line beneath it say what they are
 * looking at. The card opens the dish so the portion and the extras can be
 * chosen, and the round button puts the dish in the bag as it is. Once it is
 * in the bag, the card keeps its white ground, marks itself with a check and
 * swaps the button for a stepper that can take the dish back out.
 */
export function MenuItemCard({
  item,
  href,
  onAdd,
  onDecrement,
  quantity = 0,
}: {
  item: MenuItem;
  href: string;
  onAdd: () => void;
  onDecrement: () => void;
  quantity?: number;
}) {
  const selected = quantity > 0;

  return (
    <div className="relative w-[160px] shrink-0 snap-start">
      <div className="relative z-10">
        <div className="relative">
          {selected ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 z-0 rounded-[20px] bg-surface outline outline-2 outline-brand"
            />
          ) : null}

          <span className="relative z-10 block aspect-square w-full overflow-hidden rounded-[14px] bg-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={deliveryUrl(item.image.src, 480)}
              srcSet={deliverySrcSet(item.image.src)}
              alt={item.image.alt}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
              draggable={false}
            />

            <span className="absolute left-2 top-2 z-20 rounded-full bg-white/95 px-2 py-1 text-[11.5px] font-bold tracking-[-0.01em] text-ink shadow-[0_2px_8px_rgb(20_18_15/0.18)]">
              GHC{item.price}
            </span>

            {selected ? (
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 z-20 grid h-6 w-6 place-items-center rounded-full bg-brand-solid text-white shadow-[0_2px_8px_rgb(20_18_15/0.24)]"
              >
                <Icon name="check" size={13} />
              </span>
            ) : null}
          </span>

          {selected ? (
            <MenuQuantityStepper
              itemName={item.name}
              quantity={quantity}
              onDecrement={onDecrement}
              onIncrement={onAdd}
              className="absolute inset-x-2 bottom-2 z-20"
            />
          ) : (
            <button
              type="button"
              onClick={onAdd}
              aria-label={`Add ${item.name} to your cart`}
              className="absolute bottom-2 right-2 z-20 grid h-11 w-11 place-items-center rounded-full bg-white text-brand shadow-[0_3px_10px_rgb(20_18_15/0.24)] transition active:scale-95"
            >
              <Icon name="plus" size={19} />
            </button>
          )}

          <Link
            href={href}
            className="absolute inset-0 z-10 rounded-[14px]"
            aria-label={`Order ${item.name}`}
          />
        </div>

        <p className="mt-2 line-clamp-2 text-[13.5px] font-semibold leading-tight tracking-[-0.01em] text-ink">
          {item.name}
        </p>
        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted">
          {item.description}
        </p>

        {item.popular || item.vegetarian ? (
          <span className="mt-1.5 flex items-center gap-1.5">
            {item.popular ? (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-brand-ink">
                Popular
              </span>
            ) : null}
            {item.vegetarian ? <Tag>Veg</Tag> : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}
