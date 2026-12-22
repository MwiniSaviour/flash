import type { ImageAsset } from "@/lib/flash/types";
import type { PromoBannerRow } from "@/lib/flash/rows";

export type PromoBannerCategory = "app" | "affiliate" | "update";

export const PROMO_BANNER_CATEGORIES: PromoBannerCategory[] = ["app", "affiliate", "update"];

export const PROMO_CATEGORY_META: Record<
  PromoBannerCategory,
  { label: string; icon: "sparkles" | "wallet" | "megaphone" }
> = {
  app: { label: "App", icon: "sparkles" },
  affiliate: { label: "Affiliate", icon: "wallet" },
  update: { label: "Update", icon: "megaphone" },
};

export interface PromoBanner {
  id: string;
  category: PromoBannerCategory;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  image?: ImageAsset;
  imagePublicId?: string;
  active: boolean;
  position: number;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromoBannerDraft {
  category: PromoBannerCategory;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  imageSrc: string | null;
  imageAlt: string | null;
  imagePublicId: string | null;
  active: boolean;
  position: number;
  startsAt: string | null;
  endsAt: string | null;
}

export interface PromoBannerInput {
  category: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  imageSrc?: string | null;
  imageAlt?: string | null;
  imagePublicId?: string | null;
  active: boolean;
  position: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

export type PromoBannerValidation =
  | { ok: true; value: PromoBannerDraft }
  | { ok: false; error: string };

export function isPromoBannerCategory(value: string): value is PromoBannerCategory {
  return (PROMO_BANNER_CATEGORIES as string[]).includes(value);
}

export function isExternalPromoHref(href: string): boolean {
  return href.startsWith("https://");
}

export function isSafePromoCtaHref(href: string): boolean {
  if (href.startsWith("https://")) {
    try {
      const url = new URL(href);
      return url.protocol === "https:" && Boolean(url.hostname);
    } catch {
      return false;
    }
  }

  return (
    href.startsWith("/") &&
    !href.startsWith("//") &&
    !href.includes("\\") &&
    !href.includes("://")
  );
}

export function validatePromoBannerInput(input: PromoBannerInput): PromoBannerValidation {
  const category = input.category.trim();
  if (!isPromoBannerCategory(category)) {
    return { ok: false, error: "Choose a valid banner category." };
  }

  const title = input.title.trim();
  const body = input.body.trim();
  const ctaLabel = input.ctaLabel.trim();
  const ctaHref = input.ctaHref.trim();

  if (!title || !body || !ctaLabel || !ctaHref) {
    return { ok: false, error: "Title, body, CTA label and CTA link are required." };
  }

  if (!isSafePromoCtaHref(ctaHref)) {
    return { ok: false, error: "CTA link must be an internal path or an https:// URL." };
  }

  if (!Number.isInteger(input.position) || input.position < 0) {
    return { ok: false, error: "Position must be a non-negative whole number." };
  }

  const imageSrc = (input.imageSrc ?? "").trim() || null;
  const imageAlt = (input.imageAlt ?? "").trim() || null;
  const imagePublicId = imageSrc ? (input.imagePublicId ?? "").trim() || null : null;

  if (imageSrc && !imageAlt) {
    return { ok: false, error: "Add alt text describing the banner image." };
  }

  const startsAt = normalizeOptionalDate(input.startsAt);
  if (startsAt === "invalid") {
    return { ok: false, error: "Start date is not a valid date." };
  }

  const endsAt = normalizeOptionalDate(input.endsAt);
  if (endsAt === "invalid") {
    return { ok: false, error: "End date is not a valid date." };
  }

  if (startsAt && endsAt && new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
    return { ok: false, error: "End date cannot be earlier than start date." };
  }

  return {
    ok: true,
    value: {
      category,
      title,
      body,
      ctaLabel,
      ctaHref,
      imageSrc,
      imageAlt: imageSrc ? imageAlt : null,
      imagePublicId,
      active: input.active,
      position: input.position,
      startsAt,
      endsAt,
    },
  };
}

function normalizeOptionalDate(value: string | null | undefined): string | null | "invalid" {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "invalid";
  return date.toISOString();
}

export function toPromoBanner(row: PromoBannerRow): PromoBanner {
  return {
    id: row.id,
    category: row.category as PromoBannerCategory,
    title: row.title,
    body: row.body,
    ctaLabel: row.cta_label,
    ctaHref: row.cta_href,
    image:
      row.image_src && row.image_alt
        ? { src: row.image_src, alt: row.image_alt }
        : undefined,
    imagePublicId: row.image_public_id ?? undefined,
    active: row.active,
    position: row.position,
    startsAt: row.starts_at ?? undefined,
    endsAt: row.ends_at ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function isPromoBannerLive(banner: PromoBanner, now: Date = new Date()): boolean {
  if (!banner.active) return false;

  const current = now.getTime();
  if (banner.startsAt) {
    const start = new Date(banner.startsAt).getTime();
    if (Number.isNaN(start) || current < start) return false;
  }
  if (banner.endsAt) {
    const end = new Date(banner.endsAt).getTime();
    if (Number.isNaN(end) || current > end) return false;
  }

  return true;
}

export function sortPromoBanners(banners: PromoBanner[]): PromoBanner[] {
  return [...banners].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}
