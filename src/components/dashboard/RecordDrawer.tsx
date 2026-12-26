"use client";

import { useState } from "react";

import { Icon } from "@/components/flash/Icon";
import { PhotoUpload } from "@/components/flash/PhotoUpload";
import { Sheet } from "@/components/flash/Sheet";
import { useToast } from "@/components/flash/ToastProvider";
import { sellerFormImage } from "@/lib/media/seller-images";
import { deliveryUrl } from "@/lib/media/url";
import { cn } from "@/lib/utils";

export type DrawerField =
  | { type: "text"; name: string; label: string; placeholder?: string }
  | { type: "number"; name: string; label: string; min?: number; max?: number }
  | { type: "textarea"; name: string; label: string }
  | { type: "tags"; name: string; label: string }
  | { type: "date"; name: string; label: string }
  | {
      type: "image";
      name: string;
      label: string;
      uploadKind: "cover" | "dish" | "poster";
    };

export type DrawerValues = Record<string, string | number>;

const INPUT =
  "h-11 w-full rounded-[11px] border border-line bg-paper px-3 text-[13.5px] text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none";

/**
 * The edit/create drawer.
 *
 * One form shape for every product a console manages: text, amounts, tags,
 * scheduled dates and a photo the seller uploads. The owning table supplies
 * the fields and the save action; the drawer owns only the form state and the
 * busy/error states.
 */
export function RecordDrawer({
  userId = "",
  title,
  fields,
  initial,
  onSave,
  onClose,
}: {
  userId?: string;
  title: string;
  fields: DrawerField[];
  initial: DrawerValues;
  onSave: (values: DrawerValues) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}) {
  const [values, setValues] = useState<DrawerValues>(initial);
  const [busy, setBusy] = useState(false);
  const notify = useToast();
  const missingPhoto = fields.some(
    (field) =>
      field.type === "image" &&
      !sellerFormImage(String(values[field.name] ?? ""), userId),
  );

  const set = (name: string, value: string | number) =>
    setValues((current) => ({ ...current, [name]: value }));

  async function save() {
    setBusy(true);
    const result = await onSave(values);
    setBusy(false);
    if (!result.ok) {
      notify(result.error ?? "That change could not be saved.");
      return;
    }
    onClose();
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy || missingPhoto}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-brand-solid text-[14px] font-bold text-white transition hover:bg-brand-solid-hover disabled:opacity-60"
          >
            <Icon name="check" size={15} />
            {busy ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink"
          >
            Cancel
          </button>
        </div>
      }
    >
      <div className="space-y-3.5">
        {fields.map((field) => {
          if (field.type === "image") {
            const src = sellerFormImage(String(values[field.name] ?? ""), userId);

            return (
              <div key={field.name}>
                <span className="mb-1.5 block text-[12px] font-semibold text-muted">
                  {field.label} <span className="text-brand-ink">(required)</span>
                </span>
                {src ? (
                  <div className="mb-3 h-32 overflow-hidden rounded-[12px] border border-line bg-media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={deliveryUrl(src, 480)}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                ) : (
                  <p className="mb-3 rounded-[10px] bg-paper px-3 py-2 text-[12.5px] text-muted">
                    Upload a photo to save this product.
                  </p>
                )}
                <PhotoUpload
                  kind={field.uploadKind}
                  label={src ? "Replace photo" : "Upload a photo"}
                  value={src}
                  onChange={(url) => set(field.name, url)}
                />
              </div>
            );
          }

          return (
            <label key={field.name} className="block">
              <span className="mb-1 block text-[12px] font-semibold text-muted">
                {field.label}
              </span>
              {field.type === "textarea" ? (
                <textarea
                  data-field={field.name}
                  value={String(values[field.name] ?? "")}
                  onChange={(event) => set(field.name, event.target.value)}
                  rows={3}
                  className={cn(INPUT, "h-auto py-2.5")}
                />
              ) : field.type === "tags" ? (
                <input
                  type="text"
                  data-field={field.name}
                  value={String(values[field.name] ?? "")}
                  onChange={(event) => set(field.name, event.target.value)}
                  placeholder="Bestseller, Smoky"
                  className={INPUT}
                />
              ) : (
                <input
                  type={field.type}
                  data-field={field.name}
                  value={String(values[field.name] ?? "")}
                  onChange={(event) =>
                    set(
                      field.name,
                      field.type === "number" ? Number(event.target.value) : event.target.value,
                    )
                  }
                  min={field.type === "number" ? field.min : undefined}
                  max={field.type === "number" ? field.max : undefined}
                  className={INPUT}
                />
              )}
            </label>
          );
        })}
      </div>
    </Sheet>
  );
}
