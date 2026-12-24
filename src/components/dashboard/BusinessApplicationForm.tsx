"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { Icon } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";
import { applyForBusiness } from "@/lib/flash/business-actions";
import { UNIFIED_DRIVER_APPLICATION_URL } from "@/lib/flash/links";
import type { BusinessKind } from "@/lib/flash/types";
import { cn } from "@/lib/utils";

const KINDS: { value: BusinessKind; label: string; detail: string }[] = [
  {
    value: "restaurant",
    label: "A kitchen",
    detail: "Cook, set your menu and your prices, and take orders.",
  },
  {
    value: "events",
    label: "Events",
    detail: "Post events, set what a ticket costs, and see who is coming.",
  },
];

/**
 * The application.
 *
 * One form, three kinds of business. It asks for what the team needs to
 * approve: the name, who to reach, where the business is and what it is.
 */
export function BusinessApplicationForm() {
  const [kind, setKind] = useState<BusinessKind>("restaurant");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [city, setCity] = useState("");
  const [about, setAbout] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [formError, setFormError] = useState("");
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const notify = useToast();

  function submit() {
    if (!agreed) {
      setFormError("Agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }
    if (!declared) {
      setFormError("Confirm the declaration of intent to continue.");
      return;
    }
    setFormError("");
    startTransition(async () => {
      const result = await applyForBusiness({
        kind,
        name,
        phone,
        neighbourhood,
        city,
        about,
        acceptedTerms: agreed,
        declaration: declared,
      });

      if (!result.ok) {
        notify(result.error);
        return;
      }

      setSent(true);
    });
  }

  if (sent) {
    return (
      <div className="rounded-[20px] border border-line/90 bg-surface p-5 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success-ink">
          <Icon name="check" size={28} />
        </span>
        <h2 className="mt-4 text-[20px] font-bold tracking-[-0.02em] text-ink">
          Application sent
        </h2>
        <p className="mx-auto mt-1.5 max-w-[36ch] text-[13.5px] leading-relaxed text-muted">
          The ScalDive team reads every application. You will get an update at your account email once it is
          approved - and the console opens the moment it is.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link
            href="/dashboard"
            className="flex h-[48px] items-center justify-center gap-2 rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover"
          >
            Go to your dashboard
            <Icon name="arrow-right" size={16} />
          </Link>
          <Link
            href="/profile"
            className="flex h-[46px] items-center justify-center rounded-[12px] border border-line bg-surface text-[14px] font-semibold text-ink"
          >
            Back to your profile
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <fieldset>
        <legend className="text-[15px] font-bold tracking-[-0.01em] text-ink">
          What do you want to run?
        </legend>

        <div className="mt-2.5 space-y-2">
          {KINDS.map((option) => {
            const active = option.value === kind;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setKind(option.value)}
                aria-pressed={active}
                className={cn(
                  "flex w-full items-start gap-3 rounded-[14px] border p-3.5 text-left transition",
                  active
                    ? "border-brand/45 bg-brand-soft/40"
                    : "border-line/90 bg-surface hover:border-line-strong",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                    active ? "border-brand-solid bg-brand-solid" : "border-line-strong bg-surface",
                  )}
                >
                  {active ? <Icon name="check" size={12} className="text-white" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-bold text-ink">{option.label}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">
                    {option.detail}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <a
          href={UNIFIED_DRIVER_APPLICATION_URL}
          className="mt-2.5 flex w-full items-start gap-3 rounded-[14px] border border-brand-solid bg-brand-solid p-3.5 text-left text-white shadow-brand transition hover:border-brand-solid-hover hover:bg-brand-solid-hover active:bg-brand-solid-pressed"
        >
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-white/60 bg-white/15">
            <Icon name="arrow-right" size={11} className="text-white" />
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] font-bold text-white">Driving?</span>
            <span className="mt-0.5 block text-[12.5px] leading-snug text-white">
              Apply through the unified driver application form on ScalMart.
            </span>
          </span>
        </a>
      </fieldset>

      <div className="mt-5">
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-muted">
            The name of the business
          </span>
          <input
            data-field="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Auntie Muni's Kitchen"
            className="h-12 w-full rounded-[12px] border border-line bg-surface px-3.5 text-[14px] text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 block text-[12px] font-semibold text-muted">Phone</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+233 24 000 0000"
            className="h-12 w-full rounded-[12px] border border-line bg-surface px-3.5 text-[14px] text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 block text-[12px] font-semibold text-muted">Where you are</span>
          <input
            value={neighbourhood}
            onChange={(event) => setNeighbourhood(event.target.value)}
            placeholder="Osu"
            className="h-12 w-full rounded-[12px] border border-line bg-surface px-3.5 text-[14px] text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 block text-[12px] font-semibold text-muted">City</span>
          <input
            data-field="city"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="Accra"
            className="h-12 w-full rounded-[12px] border border-line bg-surface px-3.5 text-[14px] text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 block text-[12px] font-semibold text-muted">
            What do you do, and what does the customer get?
          </span>
          <textarea
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            rows={3}
            placeholder="Ghanaian home cooking out of Osu, packed to travel and delivered within 30 minutes."
            className="w-full rounded-[12px] border border-line bg-surface px-3.5 py-3 text-[14px] leading-relaxed text-ink placeholder:text-muted focus:border-brand/50 focus:outline-none"
          />
        </label>

        <label className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => {
              setAgreed(event.target.checked);
              if (event.target.checked) setFormError("");
            }}
            className="mt-0.5 size-4 shrink-0 accent-brand"
          />
          <span>
            I have read and agree to the{" "}
            <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-bold text-brand underline">
              Privacy Policy
            </Link>
            .
          </span>
        </label>

        <label className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
          <input
            type="checkbox"
            checked={declared}
            onChange={(event) => {
              setDeclared(event.target.checked);
              if (event.target.checked) setFormError("");
            }}
            className="mt-0.5 size-4 shrink-0 accent-brand"
          />
          <span>
            <span className="font-bold text-ink">Declaration of intent.</span> I declare that the
            information I have provided is true and complete, and that I intend to operate this
            business lawfully in Ghana in accordance with ScalDive&apos;s Terms of Service.
          </span>
        </label>

        {formError ? (
          <p role="alert" className="mt-3 rounded-[10px] border border-danger/25 bg-danger-soft px-3 py-2 text-[12px] font-medium text-danger">
            {formError}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={submit}
        disabled={isPending}
        className="mt-5 flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-brand-solid text-[15px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover active:bg-brand-solid-pressed disabled:opacity-80"
      >
        {isPending ? "Sending…" : "Send the application"}
        <Icon name="arrow-right" size={16} />
      </button>

      <p className="mt-3 text-center text-[12px] leading-relaxed text-muted-soft">
        You can browse ScalDive as a guest while you wait.
      </p>
    </div>
  );
}
