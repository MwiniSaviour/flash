# Seller imagery, console navigation, and settlement visibility — design

Date: 2026-12-23
Status: approved for implementation

## Goal

1. Remove default food and event photography from seller storefronts and seller image uploads. Every seller-controlled image must be an owned upload, and legacy or stock rows must display a neutral placeholder.
2. Remove the crossed-out `Business hub`, `My products`, and `Notifications` navigation from the console chrome. Accounts that run one console business go straight to that console; accounts with two or more console businesses get a segmented business switcher in the top bar, styled like the supplied reference.
3. Persist settlement configuration visibly: sellers who have saved payout details see a masked summary instead of a blank form, and changing details requires deliberate re-entry without exposing the full account number.

## Sources reviewed

- User screenshots supplied 2026-12-23: crossed-out sidebar links, numbered header slots, and the `ScalMart | ScalDive` segmented switcher reference.
- `src/components/dashboard/ConsoleShell.tsx`, `ConsoleTopbar.tsx`, `ConsoleMobileNav.tsx`, `ConsoleBottomNav.tsx`, `BusinessSwitcher.tsx`, `ConsoleHeader.tsx`, `SettlementForm.tsx`, `SellerProducts.tsx`, `ConsoleTables.tsx`, `RecordDrawer.tsx`, `CoverPicker.tsx`.
- `src/components/flash/PhotoUpload.tsx`, `Icon.tsx`, `FlashLogo.tsx`; `src/app/globals.css`.
- `src/app/(console)/layout.tsx`, all `/dashboard` pages, restaurant/events `[businessId]` layouts, and the two settlement pages.
- `src/lib/flash/console.ts`, `console-access.ts`, `repository.ts`, `rows.ts`, `types.ts`, `covers.ts`, `actions.ts`, `business-actions.ts`, `product-actions.ts`, `delivery.ts`, `public-reads.ts`.
- `src/lib/media/url.ts`, `actions.ts`, `cloudinary.ts`; `scripts/check-media.mjs`.
- `supabase/migrations/20261119150000_business_settlement.sql`, `src/lib/supabase/schema.sql`, `supabase/seed.sql`.
- `docs/superpowers/specs/2026-12-22-sidebar-promos-blog-footer-design.md` for spec style and prior decisions.

## Decisions

1. **One seller image policy, applied on read and write.** Reads expose a seller image only when it is a Cloudinary upload in this project's media folder; everything else becomes one neutral bundled placeholder. Writes accept only an owned Cloudinary upload in the signed-in seller's folder. Stock catalogue paths, empty strings, placeholders, other accounts' uploads, and arbitrary URLs are rejected on write.
2. **No schema migration and no destructive data changes.** Existing `image_src` values in `businesses`, `restaurants`, `menu_items`, and `events` stay untouched. Display normalization hides stock and legacy images without clearing stored data or deleting assets. Admin promo artwork, customer avatars, and marketing imagery are out of this scope.
3. **The placeholder is authored, not photographed.** Add a neutral SVG asset (`public/assets/images/seller-placeholder.svg`) with a soft surface ground and a simple generic mark, plus contextual neutral alt text such as `No dish photo uploaded yet`. Document it as an original project asset in `docs/assets-provenance.md`. Existing stock photography files remain in the repository for non-seller uses and are not removed.
4. **Seller forms force an upload.** The catalogue pickers and default cover fallbacks are removed from seller flows. Create actions require an owned image; edit actions may retain an existing owned upload, but an existing stock, empty, or placeholder image requires a replacement upload. If Cloudinary is unavailable, seller forms show a clear blocking upload error and cannot save with a fallback image.
5. **The sidebar hub block is removed, not merely hidden.** `Business hub`, `My products`, and `Notifications` disappear unconditionally from the desktop sidebar, mobile console drawer, and the hub-style mobile bottom tabs. The notification bell remains the notifications entry point. No replacement hub tab bar is added.
6. **Console routing is centralized and count-based.** Console businesses are `restaurant` and `events` records only; `pending` and `declined` count, `driver` records do not. Zero console businesses go to `/business/apply`; one goes directly to that business's console; two or more open the `/dashboard` hub. `/dashboard/products` is available only in the two-or-more state, and displays products only for the kinds the account owns.
7. **The switcher is a header segmented pill.** For two or more console businesses, one pill renders with one segment per console business, showing the kind icon and business name. The current segment is orange (`bg-brand-solid` with `brand-fg` text); inactive segments are muted and hover to ink. At `lg` and above the pill sits inline in the top-bar action cluster next to the notification bell and profile. Below `lg` it becomes a full-width, horizontally scrollable row inside the same sticky header. It is only one DOM instance. On hub and notifications pages, where there is no current console, no segment is active. Below two console businesses it renders nothing.
8. **The reference labels map to the account's businesses.** The screenshot labels `ScalMart` and `ScalDive` are illustrative brand names. `ScalMart` is the separate shared admin console and has no local logo or switcher role here; each segment uses the existing console business name and its kind icon (`bowl` for kitchens, `ticket` for events).
9. **Settlement display is derived from stored columns and is intentionally partial.** `toBusiness` reads the existing settlement columns and builds a safe summary containing only configured/verified state, type, bank code, and last four digits. The Paystack recipient code and any full account data never leave the server. A summary is configured only when the stored bank, a four-digit masked account, a valid type, a recipient code, and the verified flag are all present; incomplete legacy rows are unconfigured and never shown as verified.
10. **One shared settlement screen and one kind-aware action.** Both console settlement routes render the same server screen with an explicit `kind`. `saveSettlementDetails` takes `kind`, performs one `requireApproved(kind, businessId)` ownership gate, and returns the updated safe summary instead of the recipient code. No payment-provider or database-schema behavior changes.

## Architecture

```
src/lib/media/
  seller-images.ts                 placeholder, display normalization, owned-write check
  url.ts                           generic Cloudinary URL helpers (unchanged contract)
public/assets/images/
  seller-placeholder.svg           neutral original placeholder
src/lib/flash/
  rows.ts                          settlement columns on BusinessRow
  types.ts                         SettlementSummary on Business
  repository.ts                    hydrate settlement; normalize seller images
  console.ts                       console count + entry target policy
  delivery.ts                      normalize order/tracking images
  actions.ts                       updateCover uses owned-upload policy
  business-actions.ts              write validation; settlement kind gate + summary
  product-actions.ts               saveProduct requires owned upload
src/components/dashboard/
  BusinessSwitcher.tsx             header segmented pill
  ConsoleTopbar.tsx                hosts switcher near bell/profile
  ConsoleShell.tsx                 sidebar without hub links/switcher
  ConsoleMobileNav.tsx             drawer without hub links/switcher
  ConsoleBottomNav.tsx             console-only mobile tabs
  SettlementForm.tsx               summary/change and blank re-entry states
  SettlementScreen.tsx             shared server settlement screen
```

Shared read helper shape: `sellerDisplayImage(src, alt, context)` returns the stored owned asset or `{ src: SELLER_IMAGE_PLACEHOLDER_SRC, alt: placeholderAlt(context) }`. Shared write helper shape: `requireOwnedSellerImage(src, userId)` accepts only an owned Cloudinary URL (non-empty, `isOwnedCloudinaryUrl`) and returns a clear field error otherwise. `isAllowedImageUrl`'s `/assets/images/` catalogue allowance is not used on any seller write path.

## 1. Seller-owned imagery

### Reads

Every seller image mapping goes through the display helper:

- `toEvent`, `toRestaurant`, menu item mapping, booking mapping (`listBookings` in `repository.ts`), and any inline raw mappings for search, recommendations, checkout drafts, tickets, tracking, and seller console previews.
- `orderToDelivery` and `orderToPastDelivery` in `delivery.ts`.
- Storefront metadata and JSON-LD image URLs are built from the same normalized asset, so stock paths never reach structured data.
- The seller console shows the placeholder for legacy rows, and the seller forms treat that placeholder as “no uploaded image yet”.

Stock or external values that are currently stored continue to exist in the database. They simply resolve to the placeholder at read time. Seeded rows therefore show the neutral placeholder on storefronts instead of stock food photography.

### Writes

- **Application:** `applyForBusiness` stores an empty `image_src` (and neutral or empty alt) for a new kitchen, never `COVER_IMAGES[0]`. No image is collected during application.
- **Dish create:** `publishMenuItem` requires an owned upload. Missing, stock, placeholder, foreign, or arbitrary values fail with a field-level message. `imageAlt` may default to a neutral generated alt based on the dish name, but the image source itself is required.
- **Dish edit:** `updateMenuItem` accepts a new owned upload, or retains the existing value only when that existing value is already an owned Cloudinary upload. A legacy stock/empty image requires a replacement.
- **Event create/edit:** the event create action and `updateEvent` require an owned poster on create; edits may retain an existing owned poster but require a replacement for legacy stock/empty posters. Closing, publishing, or changing non-image event fields remains unaffected.
- **Cover:** `updateCover` stops accepting catalogue images via `findCover`; it requires an owned Cloudinary upload. It still reads the raw previous image before Cloudinary cleanup so replacing a legacy row can clean up any owned prior asset when present.
- **Products:** `saveProduct` validates the submitted image through the same owned-upload policy for both events and restaurants. Create requires one; edit accepts a retained owned image or a new one. The action returns a clear error when the image is missing or not owned; it never silently stores an empty or stock source.
- **Upload error:** `uploadImageAction` for seller kinds no longer tells the user to choose a catalogue photo when Cloudinary is not configured. It explains that uploads are unavailable and that a photo is required to save.

### Seller form changes

- `CoverPicker.tsx`, `ConsoleTables.tsx`, `RecordDrawer.tsx`, and `SellerProducts.tsx` lose catalogue source lists, default image selection, and stock previews. They keep `PhotoUpload` and the existing upload kinds (`cover`, `dish`, `poster`).
- Edit forms initialize the image field from the displayed asset only when it is an owned upload; otherwise the field starts blank. The form shows the upload control as required and disables save until an owned image is chosen.
- After a successful upload, the returned Cloudinary URL becomes the submitted value; error messages remain in place and do not discard other field values.
- Existing forms that allow image upload without forcing it (where an image was optional before) are updated so the new-create path cannot submit without an upload.

## 2. Console navigation and header switcher

### Sidebar, drawer, and bottom tabs

- `ConsoleShell` removes the `hubLinks` array and its `<nav aria-label="Business">` block, and stops rendering `BusinessSwitcher`. The sidebar keeps the brand home link, the console sections for the current console, and the bottom navigation. On hub pages, the sidebar contains the brand link only.
- `ConsoleMobileNav` removes the three hub links and the `BusinessSwitcher`. Its drawer contains only the current console's sections, and it no longer needs `businesses`, `currentId`, or `onNavigate`.
- `ConsoleBottomNav` removes `HUB_TABS` and the no-console branch. It renders only when both `kind` and `businessId` are present; hub, products, and notifications pages on phones no longer show the three hub tabs.
- The notifications bell still links to `/dashboard/notifications`. The notifications page adds a clear way back: for a single-console account, “Back to your console” links to that console; for two or more, “Back to business hub” links to `/dashboard`.

### Switcher component

`BusinessSwitcher` receives `businesses`, optional `currentId`, and `className`. It filters with `isConsoleBusiness`, returns `null` below two businesses, and otherwise renders a single `<nav aria-label="Switch business">` containing one rounded pill container:

- Each segment is a `next/link` to `consoleHref(business.kind, business.id)` with the kind icon and the business name; long names truncate and retain an accessible full name via title/aria text.
- The active segment uses the contrast-safe orange fill (`bg-brand-solid`, `brand-fg` text, white icon) and `aria-current="page"`; inactive segments use muted text and icon with a readable hover/focus state.
- When `currentId` is absent or does not match a console business, no segment is active. This is expected on `/dashboard`, `/dashboard/products`, and `/dashboard/notifications`.
- The pill fits its content, stays compact, and does not wrap labels. Below `lg`, the containing row can scroll horizontally if names or counts exceed the viewport.

### Header placement

`ConsoleTopbar` receives the account's businesses and renders the switcher once when there are two or more console businesses:

- At `lg` and wider, the order in the right action cluster is switcher, notification bell, profile/account control. It sits close to the profile and matches the reference screenshot.
- Below `lg`, the top row keeps the title/greeting and the bell, menu, and profile controls; the switcher occupies a second full-width row inside the same sticky header. It never overlaps or hides the bell, menu, or profile.
- Console layouts already pass `businesses` and `currentId`; hub, products, and notifications pages load `listBusinesses()` and pass `businesses` so the switcher works there too. Company pages with fewer than two console businesses pay no visual cost because the component renders nothing.

### Route guards and hub discoverability

Add a shared entry-target helper in `console.ts` and use it from server pages:

- **`/dashboard`:** zero console businesses redirect to `/business/apply`; exactly one redirects to that console via `consoleHref`; two or more render the existing hub. The hub receives `businesses` for the header and shows a visible secondary action, “My products”, linking to `/dashboard/products` so the page remains discoverable after sidebar links are removed.
- **`/dashboard/products`:** zero redirects to `/business/apply`; one redirects to its console home; two or more render `SellerProducts` with only the product kinds owned by the account. A direct visit by a single-console account does not expose an all-products hub.
- **`/dashboard/restaurant` and `/dashboard/events`:** retain their index-redirect role but defer to the same count policy, so multi-console accounts go to `/dashboard` rather than bypassing the hub.
- **`/dashboard/notifications`:** stays accessible through the bell. Zero console businesses redirect to `/business/apply`; one or more render notifications, passing `businesses` to the topbar and showing the appropriate back link as described above.
- Existing owner, approval, and `canOpenBusinessConsole` gates remain in place. Pending and declined businesses still open their own console; drivers are not counted as console businesses.

## 3. Settlement summary and persistence

### Data shape

`Business.settlement` is always populated by `toBusiness` from the stored business row:

```ts
type SettlementType = "mobile_money" | "nuban";

interface SettlementSummary {
  configured: boolean;
  verified: boolean;
  type: SettlementType | null;
  bankCode: string;
  accountLast4: string;
}
```

- `configured` and `verified` are true only when the row has a non-empty bank code, a valid stored last-four value (four digits), a valid settlement type, a non-empty `transfer_recipient_code`, and `settlement_verified` is true.
- If the row is incomplete or legacy, both flags are false and the UI treats the business as unconfigured even if a stale flag was set.
- The summary deliberately omits `transfer_recipient_code`, full account numbers, and account names. `settlement_account` is already stored as only the last four digits in the database.

### Action and page behavior

- `saveSettlementDetails` accepts `kind: "restaurant" | "events"` and a business id. It gates once with `requireApproved(kind, businessId)`, validates provider, account number (9–15 digits), and type as today, creates the Paystack recipient, writes the same five stored columns, revalidates the relevant console, and returns `{ settlement }` built from the saved values. It no longer returns the recipient code to the browser.
- A shared server `SettlementScreen` is used by both console settlement pages with their explicit kind. It loads the owned business for that kind, returns `notFound()` for a foreign or wrong-kind id, and passes the kind and `settlement` summary to `SettlementForm`.
- When `configured` is true, the form shows the saved state instead of the editable fields:
  - a clear “Payout account saved” / verified indicator;
  - provider name (resolved from `getSettlementBanks()` and falling back to the stored bank code if provider lookup fails), account type, and masked account format `•••• 1234`;
  - a single “Change payout details” action.
- Choosing “Change payout details” opens the editable form with provider and account type preselected, while account number and name on the account stay empty and are required again. Saving updates the summary and clears the sensitive fields from local state.
- When `configured` is false, the editable form is shown directly, with sensible defaults for type/provider if safe legacy values exist, and account number/name empty. A successful save moves to the configured summary state without a page reload.
- Validation or provider errors preserve the values the seller typed and keep the form open. The save button is disabled while pending or while required fields are invalid.
- The settlement pages keep their existing titles/descriptions (“Payments” and “The account ScalDive pays your share into after a sale.”). No full account number or account name is persisted or echoed back.

## Error handling and observability

- Image normalization is pure and defensive: malformed URLs, empty strings, local stock paths, and unknown providers resolve to the neutral placeholder without throwing. A missing placeholder asset is still a normal local image path; tests cover the constant and delivery pass-through.
- Seller write actions return explicit field errors for missing, foreign, stock, or arbitrary images instead of silently substituting a default. Cloudinary cleanup on replacement follows the existing `commitImageWrite`/`destroyImage` lifecycle and logs failures through existing media conventions.
- Console guards fail closed: missing or failed business reads send the visitor through the zero-business target instead of rendering the hub or products page. The notifications page keeps its existing safe inbox read behavior.
- Settlement reads never expose sensitive provider identifiers. Provider list failures fall back to the stored bank code in the summary and keep the form usable when the seller chooses to change details.

## Testing

- **Image policy unit tests:** stock paths, empty strings, placeholders, external URLs, foreign Cloudinary folders, and arbitrary paths resolve to the placeholder on read; owned uploads pass through unchanged; placeholder delivery URLs pass through; write validation rejects missing, stock, placeholder, foreign, and arbitrary values and accepts owned uploads.
- **Read mapping tests:** events, restaurants, menu items, bookings, delivery orders, and past deliveries normalize legacy images; metadata/JSON-LD uses normalized assets. `scripts/check-media.mjs` assertions are updated to stop treating a stock dish photo as a valid seller pass-through and to verify placeholder and ownership rules.
- **Form/action tests:** application inserts no stock cover; create dish/event/product requires an upload; edits retain owned uploads but require replacement for legacy rows; `updateCover` rejects catalogue sources; Cloudinary-unavailable uploads show a blocking error without a catalogue fallback.
- **Console policy tests:** zero/one/two-plus targets, pending and declined inclusion, driver exclusion, pending-only accounts opening their own console, route redirects for `/dashboard`, `/dashboard/products`, and kind index pages, and product kind filtering for multi-console accounts.
- **Navigation/component tests:** sidebar, drawer, and bottom tabs contain no hub/product/notifications links; hub page renders the “My products” action for multi-console accounts; notifications shows the correct back link; `BusinessSwitcher` hides below two, renders segments with icons and names, marks the current segment active, renders no active segment on hub pages, and links to `consoleHref`; `ConsoleTopbar` renders the switcher near the bell/profile.
- **Settlement tests:** `toBusiness` hydration for complete, incomplete, and verified-but-missing-recipient rows; action kind gating and single ownership gate; returned payload contains summary only (no recipient code or full account); form configured state shows provider/type/masked account/verified/change action; change flow starts with blank account/name; errors preserve inputs; success clears account/name and updates summary.
- **Verification commands:** `npm run check`, `npm run test`, `npm run media:check`, `npm run build`.

## Out of scope

- Schema migrations or deletion/rewriting of existing stored image or settlement rows.
- Removing stock image files from `public/assets/images` or changing marketing, avatar, and admin promo artwork behavior.
- Changes to Paystack bank/recipient APIs, payout calculations, or payout history UI.
- A new client-side theme/state store, cookies, or route-driven data fetching for console navigation.
- Changes to console section contents, shared ScalMart admin screens, or driver console navigation.
- Adding a new ScalMart logo or switching between wholly separate products; the switcher only switches among the signed-in account's console businesses.
