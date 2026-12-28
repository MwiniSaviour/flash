import { getEnv } from "@/lib/env";
import { getRestaurantBySlug } from "@/lib/flash/repository";
import { storefrontPosterResponse } from "@/lib/storefront/poster-image";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;

  let kitchen;
  try {
    kitchen = await getRestaurantBySlug(slug);
  } catch (error) {
    console.error("[storefront-poster] kitchen lookup failed", { slug, error });
    return new Response("Poster unavailable.", { status: 503, headers: NO_STORE });
  }

  if (!kitchen) {
    return new Response("Kitchen not found.", { status: 404, headers: NO_STORE });
  }

  const origin = new URL(request.url).origin;
  const siteUrl = getEnv().siteUrl.replace(/\/+$/, "");
  const pageUrl = `${siteUrl}/food/${kitchen.slug}`;

  try {
    return await storefrontPosterResponse({ restaurant: kitchen, pageUrl, origin });
  } catch (error) {
    console.error("[storefront-poster] render failed", { slug, error });
    return new Response("Poster unavailable.", { status: 500, headers: NO_STORE });
  }
}
