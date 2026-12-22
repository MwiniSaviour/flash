"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";

import { Icon } from "@/components/flash/Icon";
import {
  createPromoBanner,
  deletePromoBanner,
  updatePromoBanner,
} from "@/lib/admin/promo-actions";
import {
  PROMO_BANNER_CATEGORIES,
  PROMO_CATEGORY_META,
  type PromoBanner,
  type PromoBannerCategory,
} from "@/lib/flash/promo-banners";
import { uploadImageAction } from "@/lib/media/actions";
import { deliveryUrl } from "@/lib/media/url";
import { cn } from "@/lib/utils";

type BannerFormState = {
  category: PromoBannerCategory;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  imageSrc: string;
  imageAlt: string;
  position: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
};

const EMPTY_FORM: BannerFormState = {
  category: "app",
  title: "",
  body: "",
  ctaLabel: "",
  ctaHref: "",
  imageSrc: "",
  imageAlt: "",
  position: "0",
  active: true,
  startsAt: "",
  endsAt: "",
};

const INPUT_CLASS =
  "h-10 w-full rounded-control border border-line bg-paper px-3 text-[13px] text-ink placeholder:text-muted-soft focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-60";
const LABEL_CLASS = "block text-[12.5px] font-semibold text-ink-soft";
const PRIMARY_BUTTON =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-control bg-brand-solid px-4 text-[13px] font-bold text-white transition-colors hover:bg-brand-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60";
const SECONDARY_BUTTON =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-control border border-line-strong bg-surface px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60";
const DANGER_BUTTON =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-control border border-danger/30 bg-surface px-3.5 text-[13px] font-semibold text-danger transition-colors hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60";

function toDateTimeLocal(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocal(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? trimmed : date.toISOString();
}

function formFromBanner(banner: PromoBanner): BannerFormState {
  return {
    category: banner.category,
    title: banner.title,
    body: banner.body,
    ctaLabel: banner.ctaLabel,
    ctaHref: banner.ctaHref,
    imageSrc: banner.image?.src ?? "",
    imageAlt: banner.image?.alt ?? "",
    position: String(banner.position),
    active: banner.active,
    startsAt: toDateTimeLocal(banner.startsAt),
    endsAt: toDateTimeLocal(banner.endsAt),
  };
}

function formatUtc(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date)} UTC`;
}

function formatWindow(banner: PromoBanner): string {
  if (banner.startsAt && banner.endsAt) {
    return `${formatUtc(banner.startsAt)} to ${formatUtc(banner.endsAt)}`;
  }
  if (banner.startsAt) return `From ${formatUtc(banner.startsAt)}`;
  if (banner.endsAt) return `Until ${formatUtc(banner.endsAt)}`;
  return "Always on";
}

function parsePosition(value: string): number {
  return /^\d+$/.test(value.trim()) ? Number(value.trim()) : -1;
}

export function BannerAdmin({ banners }: { banners: PromoBanner[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<"new" | string | null>(null);
  const [form, setForm] = useState<BannerFormState>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const editing = editingId === "new" ? null : banners.find((item) => item.id === editingId) ?? null;
  const locked = busy || uploading;

  const updateField = <K extends keyof BannerFormState>(key: K, value: BannerFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId("new");
    setError(null);
    setNotice(null);
  };

  const openEdit = (banner: PromoBanner) => {
    setForm(formFromBanner(banner));
    setEditingId(banner.id);
    setError(null);
    setNotice(null);
  };

  const closeEditor = () => {
    if (locked) return;
    setEditingId(null);
    setError(null);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const data = new FormData();
      data.set("file", file);
      const result = await uploadImageAction(data, "promo");

      if (!result.ok) {
        setError(result.error);
        return;
      }

      updateField("imageSrc", result.data.url);
      setNotice("Flyer uploaded. Add alt text, then save the banner.");
    } catch {
      setError("The image could not be uploaded. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => {
    updateField("imageSrc", "");
    updateField("imageAlt", "");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked || editingId === null) return;

    const creating = editingId === "new";
    setBusy(true);
    setError(null);
    setNotice(null);

    const input = {
      category: form.category,
      title: form.title,
      body: form.body,
      ctaLabel: form.ctaLabel,
      ctaHref: form.ctaHref,
      imageSrc: form.imageSrc.trim() || null,
      imageAlt: form.imageAlt.trim() || null,
      position: parsePosition(form.position),
      active: form.active,
      startsAt: fromDateTimeLocal(form.startsAt),
      endsAt: fromDateTimeLocal(form.endsAt),
    };

    try {
      const result = creating
        ? await createPromoBanner(input)
        : await updatePromoBanner(editingId, input);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setEditingId(null);
      setNotice(creating ? "Banner created." : "Banner updated.");
      router.refresh();
    } catch {
      setError("The banner could not be saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (banner: PromoBanner) => {
    if (locked) return;
    if (!window.confirm(`Delete "${banner.title}"? This cannot be undone.`)) return;

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await deletePromoBanner(banner.id);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (editingId === banner.id) setEditingId(null);
      setNotice("Banner deleted.");
      router.refresh();
    } catch {
      setError("The banner could not be deleted. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold tracking-tight text-ink">All banners</h2>
          <p className="mt-1 text-[13px] text-muted">
            Inactive and scheduled banners stay listed here.
          </p>
        </div>
        <button type="button" onClick={openCreate} disabled={locked} className={PRIMARY_BUTTON}>
          <Icon name="plus" size={16} />
          New banner
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-control border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-danger"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-control border border-success/25 bg-success-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-success-ink"
        >
          {notice}
        </p>
      ) : null}

      {editingId !== null ? (
        <section
          aria-labelledby="banner-editor-heading"
          className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="banner-editor-heading" className="text-[16px] font-bold text-ink">
                {editingId === "new" ? "New banner" : "Edit banner"}
              </h2>
              <p className="mt-1 text-[12.5px] text-muted">
                {editingId === "new"
                  ? "Saved banners appear in the sidebar as soon as they are active and in season."
                  : editing?.title}
              </p>
            </div>
            <button
              type="button"
              onClick={closeEditor}
              disabled={locked}
              aria-label="Close editor"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="banner-category" className={LABEL_CLASS}>
                  Category
                </label>
                <select
                  id="banner-category"
                  value={form.category}
                  onChange={(event) =>
                    updateField("category", event.target.value as PromoBannerCategory)
                  }
                  className={cn(INPUT_CLASS, "mt-1.5")}
                >
                  {PROMO_BANNER_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {PROMO_CATEGORY_META[category].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="banner-position" className={LABEL_CLASS}>
                  Position
                </label>
                <input
                  id="banner-position"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={form.position}
                  onChange={(event) => updateField("position", event.target.value)}
                  className={cn(INPUT_CLASS, "mt-1.5")}
                />
                <p className="mt-1 text-[12px] text-muted">Lower numbers appear first.</p>
              </div>
            </div>

            <div>
              <label htmlFor="banner-title" className={LABEL_CLASS}>
                Title
              </label>
              <input
                id="banner-title"
                type="text"
                required
                maxLength={80}
                value={form.title}
                onChange={(event) => updateField("title", event.target.value)}
                className={cn(INPUT_CLASS, "mt-1.5")}
              />
            </div>

            <div>
              <label htmlFor="banner-body" className={LABEL_CLASS}>
                Body
              </label>
              <textarea
                id="banner-body"
                required
                maxLength={220}
                rows={3}
                value={form.body}
                onChange={(event) => updateField("body", event.target.value)}
                className="mt-1.5 min-h-[88px] w-full resize-y rounded-control border border-line bg-paper px-3 py-2.5 text-[13px] leading-relaxed text-ink placeholder:text-muted-soft focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="banner-cta-label" className={LABEL_CLASS}>
                  CTA label
                </label>
                <input
                  id="banner-cta-label"
                  type="text"
                  required
                  maxLength={48}
                  value={form.ctaLabel}
                  onChange={(event) => updateField("ctaLabel", event.target.value)}
                  className={cn(INPUT_CLASS, "mt-1.5")}
                />
              </div>
              <div>
                <label htmlFor="banner-cta-href" className={LABEL_CLASS}>
                  CTA link
                </label>
                <input
                  id="banner-cta-href"
                  type="text"
                  required
                  value={form.ctaHref}
                  onChange={(event) => updateField("ctaHref", event.target.value)}
                  placeholder="/wa or https://…"
                  className={cn(INPUT_CLASS, "mt-1.5")}
                />
                <p className="mt-1 text-[12px] text-muted">
                  An internal path like /wa, or an https:// URL.
                </p>
              </div>
            </div>

            <fieldset className="rounded-control border border-line bg-paper p-3.5">
              <legend className="px-1 text-[12.5px] font-semibold text-ink-soft">
                Flyer image (optional)
              </legend>
              <p className="text-[12px] leading-relaxed text-muted">
                Text-led banners work without an image. Uploads are stored as WebP, up to 2400px.
              </p>

              {form.imageSrc ? (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={deliveryUrl(form.imageSrc, 240)}
                    alt={form.imageAlt || "Banner preview"}
                    className="h-20 w-32 shrink-0 rounded-control border border-line bg-surface-2 object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <label htmlFor="banner-image-alt" className={LABEL_CLASS}>
                        Image alt text
                      </label>
                      <input
                        id="banner-image-alt"
                        type="text"
                        required
                        maxLength={140}
                        value={form.imageAlt}
                        onChange={(event) => updateField("imageAlt", event.target.value)}
                        placeholder="Describe what is in the flyer"
                        className={cn(INPUT_CLASS, "mt-1.5")}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={removeImage}
                      disabled={locked}
                      className={SECONDARY_BUTTON}
                    >
                      Remove image
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="mt-3">
                <label htmlFor="banner-image-file" className={LABEL_CLASS}>
                  {form.imageSrc ? "Replace image" : "Upload image"}
                </label>
                <input
                  id="banner-image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/heic"
                  onChange={handleFile}
                  disabled={locked}
                  className="mt-1.5 block w-full text-[12.5px] text-muted file:mr-3 file:rounded-control file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-[12.5px] file:font-semibold file:text-ink hover:file:bg-surface-3 disabled:opacity-60"
                />
                {uploading ? (
                  <p role="status" className="mt-2 text-[12px] text-muted">
                    Uploading image…
                  </p>
                ) : null}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="banner-starts-at" className={LABEL_CLASS}>
                  Starts at (optional)
                </label>
                <input
                  id="banner-starts-at"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(event) => updateField("startsAt", event.target.value)}
                  className={cn(INPUT_CLASS, "mt-1.5")}
                />
              </div>
              <div>
                <label htmlFor="banner-ends-at" className={LABEL_CLASS}>
                  Ends at (optional)
                </label>
                <input
                  id="banner-ends-at"
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(event) => updateField("endsAt", event.target.value)}
                  className={cn(INPUT_CLASS, "mt-1.5")}
                />
              </div>
            </div>
            <p className="-mt-1 text-[12px] text-muted">
              Entered in your local time. The list shows saved windows in UTC.
            </p>

            <label className="flex items-start gap-2.5 text-[13px] text-ink">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) => updateField("active", event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line-strong accent-brand-solid"
              />
              <span>
                <span className="font-semibold">Active</span>
                <span className="block text-[12px] text-muted">
                  Inactive banners stay here and never appear in the sidebar.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <button type="submit" disabled={locked} className={PRIMARY_BUTTON}>
                {busy ? "Saving…" : editingId === "new" ? "Create banner" : "Save changes"}
              </button>
              <button type="button" onClick={closeEditor} disabled={locked} className={SECONDARY_BUTTON}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {banners.length === 0 ? (
        <section className="rounded-card border border-dashed border-line-strong bg-surface px-5 py-10 text-center">
          <h2 className="text-[16px] font-bold text-ink">No banners yet</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">
            Create the first banner to fill the sidebar promo slot below the navigation.
          </p>
        </section>
      ) : (
        <ul className="space-y-3">
          {banners.map((banner) => {
            const meta = PROMO_CATEGORY_META[banner.category];
            return (
              <li
                key={banner.id}
                className="rounded-card border border-line bg-surface p-4 shadow-card"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {banner.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={deliveryUrl(banner.image.src, 240)}
                      alt={banner.image.alt}
                      className="h-20 w-32 shrink-0 rounded-control border border-line bg-surface-2 object-cover"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-20 w-32 shrink-0 items-center justify-center rounded-control border border-dashed border-line-strong bg-paper text-muted-soft"
                    >
                      <Icon name={meta.icon} size={22} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-chip bg-surface-2 px-2 py-1 text-[11.5px] font-semibold text-ink-soft">
                        <Icon name={meta.icon} size={13} />
                        {meta.label}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-chip px-2 py-1 text-[11.5px] font-semibold",
                          banner.active
                            ? "bg-success-soft text-success-ink"
                            : "bg-surface-3 text-muted",
                        )}
                      >
                        <Icon name={banner.active ? "check-circle" : "close"} size={13} />
                        {banner.active ? "Active" : "Inactive"}
                      </span>
                      <span className="rounded-chip bg-paper px-2 py-1 text-[11.5px] font-medium text-muted">
                        Position {banner.position}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-[15px] font-bold text-ink">{banner.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{banner.body}</p>
                    <p className="mt-2 text-[12.5px] text-muted">
                      CTA: {banner.ctaLabel} → {banner.ctaHref}
                    </p>
                    <p className="mt-1 text-[12.5px] text-muted">{formatWindow(banner)}</p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(banner)}
                      disabled={locked}
                      className={SECONDARY_BUTTON}
                    >
                      <Icon name="pencil" size={15} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(banner)}
                      disabled={locked}
                      className={DANGER_BUTTON}
                    >
                      <Icon name="trash" size={15} />
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
