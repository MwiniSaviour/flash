"use client";

import { useState } from "react";

import { Icon } from "@/components/flash/Icon";
import { PhotoUpload } from "@/components/flash/PhotoUpload";
import { Sheet } from "@/components/flash/Sheet";
import { TimePicker } from "@/components/flash/TimePicker";
import { useToast } from "@/components/flash/ToastProvider";
import { sellerFormImage } from "@/lib/media/seller-images";
import { deliveryUrl } from "@/lib/media/url";
import { cn } from "@/lib/utils";

import { TicketTypesEditor, type TicketTypesValue } from "./TicketTypesEditor";

type DrawerFieldBase = { name: string; label: string; optional?: boolean };

export type DrawerField =
  | ({ type: "text"; placeholder?: string } & DrawerFieldBase)
  | ({ type: "number"; min?: number; max?: number } & DrawerFieldBase)
  | ({ type: "textarea" } & DrawerFieldBase)
  | ({ type: "tags" } & DrawerFieldBase)
  | ({ type: "date" } & DrawerFieldBase)
  | ({ type: "time" } & DrawerFieldBase)
  | ({ type: "datetime" } & DrawerFieldBase)
  | ({ type: "checkbox" } & DrawerFieldBase)
  | ({ type: "select"; options: readonly string[]; placeholder?: string } & DrawerFieldBase)
  | ({ type: "multiselect"; options: readonly string[] } & DrawerFieldBase)
  | ({ type: "ticketTiers" } & DrawerFieldBase)
  | ({
      type: "image";
      uploadKind: "cover" | "dish" | "poster";
    } & DrawerFieldBase);

export type DrawerValue = string | number | boolean | string[] | TicketTypesValue;
export type DrawerValues = Record<string, DrawerValue>;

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
  businessId,
  title,
  fields,
  initial,
  onSave,
  onClose,
}: {
  userId?: string;
  businessId?: string;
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

  const set = (name: string, value: DrawerValue) =>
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
                  businessId={businessId}
                  onChange={(url) => set(field.name, url)}
                />
              </div>
            );
          }

          if (field.type === "ticketTiers") {
            return (
              <div key={field.name} data-field={field.name}>
                <TicketTypesEditor
                  label={field.label}
                  value={
                    values[field.name] as TicketTypesValue
                  }
                  onChange={(next) => set(field.name, next)}
                />
              </div>
            );
          }

          if (field.type === "checkbox") {
            return (
              <label
                key={field.name}
                className="flex items-center gap-2.5 rounded-[12px] border border-line bg-paper px-3 py-2.5"
              >
                <input
                  type="checkbox"
                  data-field={field.name}
                  checked={Boolean(values[field.name])}
                  onChange={(event) => set(field.name, event.target.checked)}
                  className="h-4 w-4 accent-brand-solid"
                />
                <span className="text-[13px] font-semibold text-ink">{field.label}</span>
              </label>
            );
          }

          const optional = field.optional ? (
            <span className="ml-1 font-normal text-muted-soft">(optional)</span>
          ) : null;

          if (field.type === "time") {
            return (
              <div key={field.name}>
                <span className="mb-1 block text-[12px] font-semibold text-muted">
                  {field.label}
                  {optional}
                </span>
                <TimePicker
                  label={field.label}
                  value={String(values[field.name] ?? "")}
                  onChange={(next) => set(field.name, next)}
                />
              </div>
            );
          }

          if (field.type === "select") {
            return (
              <label key={field.name} className="block">
                <span className="mb-1 block text-[12px] font-semibold text-muted">
                  {field.label}
                  {optional}
                </span>
                <select
                  data-field={field.name}
                  value={String(values[field.name] ?? "")}
                  onChange={(event) => set(field.name, event.target.value)}
                  className={INPUT}
                >
                  <option value="">{field.placeholder ?? "Choose one"}</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            );
          }

          if (field.type === "multiselect") {
            const selected = Array.isArray(values[field.name])
              ? (values[field.name] as string[])
              : [];
            const toggle = (option: string) =>
              set(
                field.name,
                selected.includes(option)
                  ? selected.filter((item) => item !== option)
                  : [...selected, option],
              );

            return (
              <div key={field.name} data-field={field.name}>
                <span className="mb-1 block text-[12px] font-semibold text-muted">
                  {field.label}
                  {optional}
                </span>
                <div
                  role="group"
                  aria-label={field.label}
                  className="flex flex-wrap gap-1.5"
                >
                  {field.options.map((option) => {
                    const active = selected.includes(option);
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggle(option)}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-[12px] font-semibold transition",
                          active
                            ? "border-brand-solid bg-brand-solid text-white"
                            : "border-line bg-surface text-ink hover:border-line-strong",
                        )}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }

          return (
            <label key={field.name} className="block">
              <span className="mb-1 block text-[12px] font-semibold text-muted">
                {field.label}
                {optional}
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
                  type={field.type === "datetime" ? "datetime-local" : field.type}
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
                  step={field.type === "datetime" ? 60 : undefined}
                  placeholder={field.type === "text" ? field.placeholder : undefined}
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
