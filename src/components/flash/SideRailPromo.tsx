"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/flash/Icon";
import {
  isExternalPromoHref,
  PROMO_CATEGORY_META,
  type PromoBanner,
  type PromoBannerCategory,
} from "@/lib/flash/promo-banners";
import { cn } from "@/lib/utils";
import { deliverySrcSet, deliveryUrl } from "@/lib/media/url";

const AUTO_ADVANCE_MS = 6000;

const CATEGORY_STYLES: Record<
  PromoBannerCategory,
  {
    card: string;
    chip: string;
    body: string;
    cta: string;
    controls: string;
    controlHover: string;
    divider: string;
    dot: string;
    dotIdle: string;
  }
> = {
  app: {
    card: "border-brand/25 bg-brand-soft text-ink",
    chip: "bg-surface/80 text-brand-ink",
    body: "text-ink-soft/80",
    cta: "text-brand-ink",
    controls: "text-ink-soft",
    controlHover: "hover:bg-ink/5",
    divider: "border-brand/15",
    dot: "bg-brand-ink",
    dotIdle: "bg-brand-ink/25",
  },
  affiliate: {
    card: "border-success/25 bg-success-soft text-ink",
    chip: "bg-surface/80 text-success-ink",
    body: "text-ink-soft/80",
    cta: "text-success-ink",
    controls: "text-ink-soft",
    controlHover: "hover:bg-ink/5",
    divider: "border-success/20",
    dot: "bg-success-ink",
    dotIdle: "bg-success-ink/25",
  },
  update: {
    card: "border-icon-idle bg-icon-idle text-paper",
    chip: "bg-surface/10 text-paper",
    body: "text-paper/85",
    cta: "text-paper",
    controls: "text-paper",
    controlHover: "hover:bg-surface/15",
    divider: "border-paper/15",
    dot: "bg-paper",
    dotIdle: "bg-paper/30",
  },
};

export function SideRailPromo({ banners }: { banners: PromoBanner[] }) {
  const [activeState, setActiveState] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const paused = hovered || focused || touched;
  const count = banners.length;
  const active = count > 0 ? Math.min(activeState, count - 1) : 0;

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || reducedMotion) return;

    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      setActiveState((current) => (current + 1) % count);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  if (count === 0) return null;

  const banner = banners[active];
  const meta = PROMO_CATEGORY_META[banner.category];
  const styles = CATEGORY_STYLES[banner.category];
  const external = isExternalPromoHref(banner.ctaHref);

  const goTo = (index: number) => {
    setActiveState(((index % count) + count) % count);
  };

  const ctaClass = cn(
    "mt-3 inline-flex items-center gap-1.5 rounded-chip text-[12.5px] font-semibold underline-offset-4 transition-opacity hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
    styles.cta,
  );
  const ctaContent = (
    <>
      {banner.ctaLabel}
      <Icon name={external ? "arrow-up-right" : "arrow-right"} size={14} />
    </>
  );

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-labelledby="sidebar-promo-heading"
      className={cn("rounded-card border p-3.5", styles.card)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => setTouched(true)}
      onTouchEnd={() => setTouched(false)}
      onTouchCancel={() => setTouched(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
          setFocused(false);
        }
      }}
    >
      <h2 id="sidebar-promo-heading" className="sr-only">
        Promotions
      </h2>

      <div
        key={banner.id}
        role="group"
        aria-roledescription="slide"
        aria-label={`${active + 1} of ${count}`}
        className="motion-safe:animate-fade"
      >
        {banner.image ? (
          <span className="mb-3 block aspect-[16/9] overflow-hidden rounded-control bg-media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={deliveryUrl(banner.image.src, 800)}
              srcSet={deliverySrcSet(banner.image.src)}
              sizes="280px"
              alt={banner.image.alt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </span>
        ) : null}

        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-chip px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em]",
              styles.chip,
            )}
          >
            <Icon name={meta.icon} size={12} />
            {meta.label}
          </span>

          {count > 1 ? (
            <span
              aria-hidden="true"
              className={cn("text-[10.5px] font-medium tabular-nums", styles.body)}
            >
              {active + 1} / {count}
            </span>
          ) : null}
        </div>

        <p className="mt-2 text-[15px] font-semibold leading-snug">{banner.title}</p>
        <p className={cn("mt-1 text-[12.5px] leading-relaxed", styles.body)}>{banner.body}</p>

        {external ? (
          <a href={banner.ctaHref} target="_blank" rel="noopener noreferrer" className={ctaClass}>
            {ctaContent}
          </a>
        ) : (
          <Link href={banner.ctaHref} className={ctaClass}>
            {ctaContent}
          </Link>
        )}
      </div>

      {count > 1 ? (
        <div
          className={cn(
            "mt-3 flex items-center justify-between border-t pt-2",
            styles.divider,
            styles.controls,
          )}
        >
          <button
            type="button"
            aria-label="Previous promotion"
            onClick={() => goTo(active - 1)}
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
              styles.controlHover,
            )}
          >
            <Icon name="chevron-left" size={16} />
          </button>

          <div className="flex items-center">
            {banners.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Show promotion ${index + 1}: ${item.title}`}
                aria-current={index === active ? "true" : undefined}
                onClick={() => goTo(index)}
                className="grid h-6 w-6 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "block h-1.5 rounded-full transition-all",
                    index === active ? cn("w-4", styles.dot) : cn("w-1.5", styles.dotIdle),
                  )}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label="Next promotion"
            onClick={() => goTo(active + 1)}
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
              styles.controlHover,
            )}
          >
            <Icon name="chevron-right" size={16} />
          </button>
        </div>
      ) : null}
    </section>
  );
}
