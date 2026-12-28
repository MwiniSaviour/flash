import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import QRCode from "qrcode";

import {
  KITCHEN_TRUST_LABEL,
  KITCHEN_TRUST_NOTE,
  hasKitchenRating,
  kitchenDeliveryNote,
  kitchenDeliveryValue,
  kitchenDistanceAway,
  kitchenEtaLabel,
  kitchenNeighbourhood,
} from "@/lib/flash/kitchen-display";
import type { Restaurant } from "@/lib/flash/types";
import { deliveryUrl } from "@/lib/media/url";

const PALETTE = {
  paper: "#f7f5f1",
  surface: "#ffffff",
  ink: "#14120f",
  muted: "#6c665f",
  mutedSoft: "#8d867d",
  line: "#e4e0d7",
  brand: "#fc5303",
  brandSolid: "#d63f08",
} as const;

const PUBLIC_DIR = path.join(process.cwd(), "public");
const FLYER_WIDTH = 1080;
const FLYER_HEIGHT = 1350;

function posterFileName(slug: string): string {
  const safe =
    slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "kitchen";
  return `${safe}-scaldive-flyer.png`;
}

async function localImageDataUrl(src: string): Promise<string | null> {
  if (!src.startsWith("/") || src.includes("..")) return null;

  const filePath = path.resolve(PUBLIC_DIR, `.${src}`);
  if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) return null;

  const extension = path.extname(filePath).toLowerCase();
  const mime =
    extension === ".png"
      ? "image/png"
      : extension === ".webp"
        ? "image/webp"
        : extension === ".jpg" || extension === ".jpeg"
          ? "image/jpeg"
          : null;
  if (!mime) return null;

  try {
    const bytes = await readFile(filePath);
    return `data:${mime};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

async function remoteImageDataUrl(src: string, origin: string): Promise<string | null> {
  try {
    const response = await fetch(new URL(src, origin), {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;

    const type = response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!type.startsWith("image/")) return null;

    const bytes = Buffer.from(await response.arrayBuffer());
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

async function posterImageDataUrl(src: string, origin: string): Promise<string | null> {
  if (src.startsWith("/")) {
    const local = await localImageDataUrl(src);
    if (local) return local;
  }
  return remoteImageDataUrl(src, origin);
}

function BrandMark() {
  const bars = [14, 30, 60, 30, 14];

  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", height: 60, marginRight: 16 }}>
        {bars.map((height, index) => (
          <div
            key={index}
            style={{
              width: 6,
              height,
              borderRadius: 3,
              backgroundColor: PALETTE.brand,
              marginRight: index === bars.length - 1 ? 0 : 10,
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            fontSize: 38,
            fontWeight: 700,
            letterSpacing: 0.5,
            lineHeight: 1,
            color: PALETTE.ink,
          }}
        >
          ScalDive
        </div>
        <div
          style={{
            fontSize: 19,
            lineHeight: 1,
            color: PALETTE.muted,
            marginTop: 6,
          }}
        >
          Experience the best!
        </div>
      </div>
    </div>
  );
}

function FlyerStat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string | null;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div
          style={{
            width: 11,
            height: 11,
            borderRadius: 6,
            backgroundColor: PALETTE.brand,
            marginRight: 10,
          }}
        />
        <div
          style={{
            fontSize: 19,
            fontWeight: 700,
            letterSpacing: 1.4,
            lineHeight: 1,
            color: PALETTE.muted,
          }}
        >
          {label.toUpperCase()}
        </div>
      </div>
      <div
        style={{
          fontSize: 36,
          fontWeight: 700,
          letterSpacing: -0.7,
          lineHeight: 1.12,
          color: PALETTE.ink,
          marginTop: 8,
        }}
      >
        {value}
      </div>
      {note ? (
        <div
          style={{
            fontSize: 21,
            lineHeight: 1.3,
            color: PALETTE.muted,
            marginTop: 5,
          }}
        >
          {note}
        </div>
      ) : null}
    </div>
  );
}

function PosterFlyer({
  restaurant,
  pageUrl,
  imageDataUrl,
  qrDataUrl,
}: {
  restaurant: Restaurant;
  pageUrl: string;
  imageDataUrl: string | null;
  qrDataUrl: string;
}) {
  const rated = hasKitchenRating(restaurant);
  const distanceAway = kitchenDistanceAway(restaurant);
  const deliveryNote = kitchenDeliveryNote(restaurant);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        backgroundColor: PALETTE.paper,
        color: PALETTE.ink,
      }}
    >
      {imageDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageDataUrl}
          alt=""
          width={FLYER_WIDTH}
          height={470}
          style={{ width: FLYER_WIDTH, height: 470, objectFit: "cover" }}
        />
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: FLYER_WIDTH,
            height: 470,
            padding: 56,
            justifyContent: "flex-end",
            backgroundImage: `linear-gradient(135deg, ${PALETTE.brandSolid} 0%, ${PALETTE.ink} 100%)`,
          }}
        >
          <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1, color: "#ffffff" }}>
            {restaurant.name}
          </div>
        </div>
      )}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          padding: "42px 60px 48px",
        }}
      >
        <BrandMark />

        <div
          style={{
            fontSize: 58,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: -1.8,
            color: PALETTE.ink,
            marginTop: 26,
          }}
        >
          {restaurant.name}
        </div>
        {restaurant.tagline ? (
          <div
            style={{
              fontSize: 26,
              lineHeight: 1.3,
              color: PALETTE.muted,
              marginTop: 10,
            }}
          >
            {restaurant.tagline}
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderTop: `2px solid ${PALETTE.line}`,
            marginTop: 26,
            paddingTop: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", marginBottom: 18 }}>
            <FlyerStat label="Ready in" value={kitchenEtaLabel(restaurant)} />
            <div style={{ width: 36 }} />
            <FlyerStat
              label="Delivery"
              value={kitchenDeliveryValue(restaurant)}
              note={deliveryNote}
            />
          </div>
          <div style={{ display: "flex", alignItems: "flex-start" }}>
            <FlyerStat
              label="Where"
              value={kitchenNeighbourhood(restaurant)}
              note={distanceAway}
            />
            <div style={{ width: 36 }} />
            {rated ? (
              <FlyerStat
                label="Rated"
                value={restaurant.rating.toFixed(1)}
                note={`${restaurant.ratingCount.toLocaleString("en-GB")} ratings`}
              />
            ) : (
              <FlyerStat
                label="Reputation"
                value={KITCHEN_TRUST_LABEL}
                note={KITCHEN_TRUST_NOTE}
              />
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginTop: "auto",
            backgroundColor: PALETTE.surface,
            border: `2px solid ${PALETTE.line}`,
            borderRadius: 26,
            padding: 24,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt=""
            width={200}
            height={200}
            style={{
              width: 200,
              height: 200,
              borderRadius: 14,
              backgroundColor: "#ffffff",
            }}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginLeft: 30,
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontSize: 32,
                fontWeight: 700,
                letterSpacing: -0.5,
                lineHeight: 1.1,
                color: PALETTE.ink,
              }}
            >
              Scan to order
            </div>
            <div
              style={{
                fontSize: 22,
                lineHeight: 1.35,
                color: PALETTE.muted,
                marginTop: 8,
              }}
            >
              Point a camera at the code and this kitchen opens on the phone.
            </div>
            <div
              style={{
                fontSize: 17,
                lineHeight: 1.2,
                color: PALETTE.mutedSoft,
                marginTop: 12,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {pageUrl}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function storefrontPosterResponse({
  restaurant,
  pageUrl,
  origin,
}: {
  restaurant: Restaurant;
  pageUrl: string;
  origin: string;
}): Promise<ImageResponse> {
  const [imageDataUrl, qrDataUrl] = await Promise.all([
    posterImageDataUrl(deliveryUrl(restaurant.image.src, 1200), origin),
    QRCode.toDataURL(pageUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 420,
      color: { dark: PALETTE.ink, light: "#ffffff" },
    }),
  ]);

  return new ImageResponse(
    <PosterFlyer
      restaurant={restaurant}
      pageUrl={pageUrl}
      imageDataUrl={imageDataUrl}
      qrDataUrl={qrDataUrl}
    />,
    {
      width: FLYER_WIDTH,
      height: FLYER_HEIGHT,
      headers: {
        "Content-Disposition": `attachment; filename="${posterFileName(restaurant.slug)}"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
