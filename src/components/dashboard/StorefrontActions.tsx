"use client";

import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";

const ICON_BUTTON =
  "grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink transition hover:border-line-strong active:scale-95 disabled:opacity-50";

export function StorefrontActions({
  name,
  url,
  posterHref,
  fileName,
}: {
  name: string;
  url: string;
  posterHref: string;
  fileName: string;
}) {
  const notify = useToast();
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const share = async () => {
    const title = `${name} on ScalDive`;
    const text = `Order from ${name} on ScalDive`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify("Could not copy the link. Use the QR code on the poster instead.");
    }
  };

  const download = async () => {
    if (downloading) return;
    setDownloading(true);

    try {
      const response = await fetch(posterHref);
      if (!response.ok) throw new Error(`Poster download failed (${response.status})`);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error("[storefront] poster download failed", error);
      notify("Could not download the poster. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="group"
      aria-label="Poster actions"
      className="no-print mt-4 flex items-center justify-center gap-2.5"
    >
      <button
        type="button"
        onClick={share}
        aria-label={copied ? "Link copied" : "Share storefront"}
        title={copied ? "Link copied" : "Share storefront"}
        className={ICON_BUTTON}
      >
        <Icon name={copied ? "check" : "share"} size={19} />
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        aria-label="Print poster"
        title="Print poster"
        className={ICON_BUTTON}
      >
        <Icon name="print" size={19} />
      </button>
      <button
        type="button"
        onClick={download}
        disabled={downloading}
        aria-busy={downloading}
        aria-label="Download poster"
        title="Download poster"
        className={ICON_BUTTON}
      >
        <Icon
          name={downloading ? "refresh" : "download"}
          size={19}
          className={downloading ? "animate-spin motion-reduce:animate-none" : undefined}
        />
      </button>
    </div>
  );
}
