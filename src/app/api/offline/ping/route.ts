/**
 * Cheap reachability probe for the offline pages.
 *
 * A 204 with no body: the offline page only needs to know ScalDive answered.
 */
export const dynamic = "force-dynamic";

const NO_STORE = {
  "cache-control": "no-store, max-age=0",
};

export async function GET() {
  return new Response(null, { status: 204, headers: NO_STORE });
}
