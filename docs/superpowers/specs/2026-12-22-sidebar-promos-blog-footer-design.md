# ScalDive sidebar promos, footer blog hub, and profile deduplication — design

Date: 2026-12-22
Status: approved for implementation

## Goal

Replace the duplicate desktop profile entry with an admin-managed animated promo
banner, reduce the footer to a single Blog destination, and keep every existing
public page independently reachable and discoverable by search engines and LLM
crawlers.

## Sources reviewed

- `src/components/flash/SideRail.tsx`, `TopBar.tsx`, `BrandHeader.tsx`
- `src/components/auth/AccountControl.tsx`, `ProfileControl.tsx`
- `src/components/marketing/SiteFooter.tsx`, `SiteHeader.tsx`, `MarketingPage.tsx`
- `src/components/home/HeroCarousel.tsx`
- `src/app/(app)/layout.tsx`, `src/app/(marketing)/layout.tsx`
- `src/proxy.ts`, `src/app/admin/page.tsx`, `src/lib/admin/auth.ts`
- `src/lib/flash/repository.ts`, `public-reads.ts`, `types.ts`, `rows.ts`
- `src/lib/media/actions.ts`, `cloudinary.ts`
- `src/app/sitemap.ts`, `src/lib/llms.ts`
- `scripts/generate-seed.mjs`, `scripts/generate-schema.mjs`, `scripts/check-sql.mjs`
- `supabase/migrations/`, `src/app/globals.css`

## Decisions

1. **The sidebar owns the promo banner.** The desktop left rail currently renders
   a second `AccountControl` row at the bottom. That row is removed and replaced
   with a compact promo carousel. `TopBar` keeps the single desktop avatar;
   `BrandHeader` remains the mobile account entry point. The promo is desktop
   only, matching the sidebar's `lg` visibility.
2. **One promo table, managed from a small Flash admin page.** `promo_banners`
   stores content and presentation order. `/admin/banners` is the only local
   admin route; only that path is exempted from the `/admin` redirect to the
   shared ScalMart console.
3. **The promo is a compact animated card, not a second hero.** It auto-advances
   every six seconds, supports explicit previous/next and dot controls, pauses on
   hover, focus and touch, and does not autoplay or animate when reduced motion
   is requested.
4. **Category colour comes from existing tokens.** App ads use the brand orange
   tints, affiliate programmes use the success green tints, and platform updates
   use the existing dark navy (`icon-idle`) token. No second accent colour is
   introduced, and every category chip carries both an icon and a word.
5. **Images are optional.** A slide can carry a Cloudinary flyer/image and alt
   text. When no image is present, the card renders a typographic flyer using
   the category ground, icon and copy. Seeded slides do not invent brand
   photography.
6. **The footer keeps one public destination.** The four existing link groups
   (23 links) are removed. The footer keeps the brand, short description,
   operator address, copyright and city line, plus one prominent Blog link.
7. **`/blog` is a public grouped index, not an article CMS.** It lists every
   existing service, company, help, explore and legal destination under readable
   groups. Existing destinations keep their own URLs and remain in the sitemap
   and LLM files. No `blog_posts` table or article editor is added.
8. **Writes are validated on the server.** Admin input is checked for allowed
   categories, required text, safe CTA URLs, ordering and active/date fields.
   Banner reads and writes use the service-role client only on the server.

## Architecture

```
src/lib/flash/
  promo-banners.ts            PromoBanner types, category metadata, validation
  data/promos.ts              seeded demo banners
  rows.ts                     PromoBannerRow
  repository.ts               listActivePromoBanners()
  public-reads.ts             promoBanners() safe read
src/lib/admin/
  promo-repository.ts         listAllPromoBanners() for the admin page
  promo-actions.ts            create, update, delete, reorder/toggle actions
src/components/flash/
  SideRail.tsx                renders SideRailPromo instead of AccountControl
  SideRailPromo.tsx           client carousel
src/components/admin/
  BannerAdmin.tsx             client list/editor and image upload control
src/app/admin/banners/page.tsx  gated admin page
src/app/(marketing)/blog/page.tsx  grouped public link hub
```

`AppLayout` fetches active banners alongside its existing reads and passes them
to `SideRail`. The admin page reads all banners server-side and passes them to
the client editor. There is no browser database access.

## Data model

New migration `supabase/migrations/20261222100000_promo_banners.sql` (name is
descriptive; the final migration timestamp may be adjusted to remain after the
latest migration).

Table `public.promo_banners`:

| Column | Type | Rules |
| --- | --- | --- |
| `id` | text | primary key, fixture or minted `bnr-…` id |
| `category` | text | not null, check in (`app`, `affiliate`, `update`) |
| `title` | text | not null |
| `body` | text | not null |
| `cta_label` | text | not null |
| `cta_href` | text | not null |
| `image_src` | text | nullable |
| `image_alt` | text | nullable; required when `image_src` is present |
| `image_public_id` | text | nullable Cloudinary id for cleanup |
| `active` | boolean | not null, default true |
| `position` | integer | not null, default 0 |
| `starts_at` | timestamptz | nullable |
| `ends_at` | timestamptz | nullable |
| `created_at` | timestamptz | not null, default now() |
| `updated_at` | timestamptz | not null, default now() |

- An index on `(active, position, created_at)` supports the public read.
- RLS is enabled. `service_role` receives select/insert/update/delete grants;
  no anonymous or authenticated policy is added because the browser never reads
  Postgres directly.
- Public reads return active rows where the current time is inside the optional
  `starts_at`/`ends_at` window, ordered by `position`, then `created_at`.
- `npm run db:schema` updates `src/lib/supabase/schema.sql`; `npm run db:seed`
  adds seeded rows to `supabase/seed.sql`; `npm run db:check` proves the mirror
  and seed agree.

Seed fixtures live in `src/lib/flash/data/promos.ts`. Initial rows cover the
three categories (an app ad, an affiliate programme and a platform update). They
use text-led flyers because no owned ScalFin/ScalMart artwork exists in the
catalogue; real flyers can be added from the admin page.

## Sidebar promo carousel

- `SideRail` no longer needs the `user` prop and no longer renders
  `AccountControl`. The bottom `mt-auto` block renders `SideRailPromo`.
- `TopBar` is unchanged and remains the only desktop account control.
- The card fits inside the rail's 216px content width with a compact height
  suitable for desktop viewports. It shows, in order:
  - category chip (icon + label) and slide position indicator;
  - optional image/flyer area with descriptive alt text, or a typographic
    flyer ground using the category tokens;
  - title, short body, and a CTA link.
- Category metadata:
  - `app`: label "App", icon `sparkles`, orange brand-soft ground.
  - `affiliate`: label "Affiliate", icon `wallet`, success-soft ground.
  - `update`: label "Update", icon `megaphone`, dark `icon-idle` ground with
    light text.
- Behaviour:
  - auto-advance every 6000ms only while the document is visible;
  - previous/next buttons with accessible names, plus dot buttons that select a
    slide and expose `aria-current`;
  - pause on pointer hover, keyboard focus within the card, and touch start;
  - when `prefers-reduced-motion: reduce` is set, do not autoplay and render the
    slide change without an animated transition;
  - do not auto-announce changing copy through a live region;
  - if there are no active banners, the bottom block is omitted.
- The CTA is a normal internal or external link. External links open safely
  (`https://` only, `rel="noreferrer"`); internal links use `next/link`.
- The carousel is not rendered on mobile because the left rail is desktop-only.

## Admin management

- `/admin/banners` is a server page wrapped in the existing `requireAdmin` gate,
  using `signInHref("/admin/banners")` for the signed-out case. Signed-out
  visitors go to sign-in; signed-in non-admins get a 404. When Clerk is not
  configured the page returns 404, and when the database is not configured it
  fails closed without inventing rows.
- `src/proxy.ts` allows `/admin/banners` (and any path segment beneath it)
  through to the local app. All other `/admin` and `/admin/*` requests continue
  to redirect to the shared ScalMart console with `?project=flash`. On
  `ADMIN_HOST`, `/admin/banners` is also included in the allowed local paths.
- The page lists all banners, including inactive and future/expired ones, sorted
  by position. Each row shows category, title, active state, date window and
  current image thumbnail.
- The editor supports create and update:
  - category; title; body; CTA label; CTA link;
  - image upload (optional), alt text and image removal;
  - position; active toggle; optional `starts_at` and `ends_at`.
- Server actions validate:
  - category is one of the three allowed values;
  - title, body, CTA label and CTA link are non-empty;
  - `cta_href` is a safe internal path beginning with `/` (not `//`) or an
    `https://` URL;
  - `ends_at` is not earlier than `starts_at`;
  - `image_alt` is present when `image_src` is present;
  - position is a non-negative whole number.
- Image upload goes through the existing media boundary. `uploadImageAction`
  gains a `kind` of `promo`; when the kind is `promo` it requires an admin
  rather than any signed-in user and stores under the admin's Cloudinary folder.
  `uploadImage` accepts the same new kind, retains the existing incoming
  transformation, and never uses `f_auto`. The promo upload path returns a
  Cloudinary-not-configured message appropriate to the admin editor instead of
  the seller-photo wording. Replacing an image and deleting a banner follow the
  existing `commitImageWrite`/`destroyImage` lifecycle so a failed database
  write removes the fresh asset and a successful replacement removes the old one.
- Successful writes revalidate `/admin/banners` and the app layout path so the
  sidebar reflects the change on the next request.

## Footer and blog hub

- `SiteFooter` removes the four-column link map and renders:
  - the ScalDive mark and short description;
  - operator address and telephone;
  - one Blog link to `/blog`;
  - the existing copyright and Wa, Ghana line.
- `/blog` lives under the marketing route group, so it uses `SiteHeader` and
  `SiteFooter`. It is a server-rendered page with:
  - a title and short explanation that this is the index of ScalDive services,
    company information and policies;
  - grouped link sections matching the existing footer groups and labels:
    Services (5), ScalDive (6), Explore (5) and Legal (7). Each section lists
    the same 23 independent destinations that previously lived in the footer.
  - accessible links using `next/link`, with no new copy that invents product
    facts.
- The footer's single Blog link is the only footer navigation link. Existing
  public URLs are unchanged and continue to render independently.

## SEO and LLM surfaces

- Add `/blog` to `src/app/sitemap.ts` with monthly change frequency and a
  moderate priority. Keep every existing sitemap entry, including all service,
  company and legal pages and dynamic event/kitchen routes.
- Add the blog hub to `llmsText()` under key pages and to `llmsFullText()` in the
  account/support/legal area so crawlers can discover the grouped index.
- Give `/blog` canonical metadata via the existing `pageSeo` helper and add
  structured data through the existing `collectionNode()` and `breadcrumbNode()`
  helpers rendered by `JsonLd`.
- No existing page is removed, redirected, or noindexed.

## Error handling and observability

- Public banner reads use the same safe-read pattern as other public reads. A
  database failure yields no banners, so the sidebar renders without the promo
  block instead of failing the whole shell.
- Admin reads and writes surface explicit error messages and never silently
  discard a failed write.
- Upload and cleanup failures are logged through the existing media logger
  conventions without exposing credentials or provider details to the browser.
- The admin page and actions fail closed without Clerk/admin or database
  configuration.

## Testing

- Unit tests for promo row mapping and active/date-window filtering.
- Unit tests for admin validation rules (category, safe CTA URL, alt text,
  date order, position).
- Unit tests for admin auth gating and proxy exemption behaviour.
- Component tests for `SideRailPromo`: renders one active slide, previous/next
  and dot selection, pauses on hover/focus, respects reduced motion, and omits
  itself when empty.
- Render tests for `SiteFooter` (single Blog link, no old columns) and `/blog`
  (all previous footer destinations are present).
- Tests for `sitemap` and LLM text including `/blog` and existing URLs.
- Full gates: `npm run check`, `npm test`, `npm run build`, `npm run db:check`,
  and `npm run media:check`.

## Out of scope

- Shared ScalMart admin console changes or cross-database banner access.
- A full blog CMS, article authoring, comments or RSS.
- New brand artwork for ScalFin or ScalMart.
- Mobile sidebar/banner placement.
- Changes to the existing mobile bottom navigation or account entry point.
