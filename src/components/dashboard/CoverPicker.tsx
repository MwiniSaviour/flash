"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Icon } from "@/components/flash/Icon";
import { PhotoUpload } from "@/components/flash/PhotoUpload";
import { useToast } from "@/components/flash/ToastProvider";
import { updateCover } from "@/lib/flash/actions";
import type { Restaurant } from "@/lib/flash/types";
import { sellerDisplayImage, sellerFormImage } from "@/lib/media/seller-images";
import { cn } from "@/lib/utils";
import { deliverySrcSet, deliveryUrl } from "@/lib/media/url";

/**
 * The cover picker.
 *
 * The photograph a customer sees first. It leads the kitchen page, the card in
 * the food list and the poster, so changing it here changes all three.
 */
export function CoverPicker({
  userId,
  businessId,
  kitchen,
  canUpload = false,
}: {
  userId: string;
  businessId: string;
  kitchen: Restaurant;
  canUpload?: boolean;
}) {
  const [cover, setCover] = useState(() => sellerFormImage(kitchen.image.src, userId));
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const notify = useToast();

  const preview = sellerDisplayImage(
    cover || kitchen.image.src,
    kitchen.image.alt,
    "restaurant",
  );
  const canSave = Boolean(cover) && cover !== kitchen.image.src;

  function save() {
    if (!cover) {
      notify("Upload a photo before saving.");
      return;
    }
    setSaved(false);

    startTransition(async () => {
      const result = await updateCover({ restaurantId: kitchen.id, imageSrc: cover });

      if (!result.ok) {
        notify(result.error);
        return;
      }

      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 2500);
    });
  }

  return (
    <div>
      <div className="overflow-hidden rounded-[16px] border border-line/90 bg-surface">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={deliveryUrl(preview.src, 1200)}
            srcSet={deliverySrcSet(preview.src)}
            sizes="(min-width: 1024px) 680px, 100vw"
            alt={preview.alt}
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
          <p className="absolute inset-x-0 bottom-0 px-4 pb-3 text-[15px] font-bold tracking-[-0.015em] text-white">
            {kitchen.name}
          </p>
        </div>
      </div>

      {canUpload ? (
        <div className="mt-4">
          <p className="mb-2.5 text-[12.5px] text-muted">
            {cover
              ? "Replace this photo with a new one from your kitchen."
              : "Upload a cover photo to update this kitchen."}
          </p>
          <PhotoUpload
            kind="cover"
            label={cover ? "Replace cover photo" : "Upload a cover photo"}
            value={cover}
            businessId={businessId}
            onChange={setCover}
          />
        </div>
      ) : (
        <p className="mt-4 rounded-[12px] bg-paper px-3.5 py-3 text-[12.5px] text-muted">
          Photo uploads are unavailable right now. A photo is required to change the cover.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={isPending || !canSave}
          className={cn(
            "inline-flex h-[46px] items-center justify-center gap-2 rounded-[12px] px-4 text-[14px] font-bold transition disabled:opacity-55",
            saved
              ? "bg-success-soft text-success-ink"
              : "bg-brand-solid text-white shadow-brand hover:bg-brand-solid-hover",
          )}
        >
          <Icon name="check" size={15} />
          {saved ? "Cover updated" : isPending ? "Saving…" : "Save cover"}
        </button>
      </div>
    </div>
  );
}
