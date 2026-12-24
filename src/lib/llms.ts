import { operator } from "@/lib/legal/entity";
import { SITE_DESCRIPTION, absoluteUrl } from "@/lib/seo";

function link(label: string, path: string) {
  return `- [${label}](${absoluteUrl(path)})`;
}

export function llmsText() {
  return `# ScalDive

> ${SITE_DESCRIPTION}

ScalDive is a ScalMint product built in Wa, Ghana. It brings event tickets, food delivery, rides and parcel delivery into one app. Listings carry their own city or town, so every published kitchen and event has a city-aware page in search and on the site.

## Key pages

${link("ScalDive in Wa", "/wa")}
${link("Event tickets in Wa", "/event-tickets-wa")}
${link("Food delivery in Wa", "/food-delivery-wa")}
${link("Rides in Wa", "/ride-hailing-wa")}
${link("Parcel delivery in Wa", "/parcel-delivery-wa")}
${link("Things to do in Wa", "/things-to-do-in-wa")}
${link("Browse events", "/events")}
${link("Browse kitchens", "/food")}
${link("Book a ride", "/ride")}
${link("Send a parcel", "/parcel")}
${link("How ScalDive works", "/how-it-works")}
${link("About ScalDive", "/about")}
${link("Help and FAQ", "/faq")}
${link("Contact ScalDive", "/contact")}
${link("For venues, kitchens and drivers", "/for-business")}
${link("Blog and site index", "/blog")}

## Services

- Event tickets: find events, compare ticket tiers and prices, book a ticket and show the scannable code at the gate.
- Food delivery: browse local kitchens, view menus with portion sizes and extras, see the delivery fee, order and track the delivery.
- Rides: compare ride classes, seats, wait time and fare before booking; keep saved places and trip history.
- Parcel delivery: send documents, electronics, clothes, groceries and small packages, with the fare shown before confirming and tracking after pickup.

## Facts

- Product name: ScalDive
- Also known as: ScalDive, scaldive, scalDive, SCALDIVE, Scaldive, ScalDive by ScalMint
- Legal operator: ${operator.legalName}
- Home base: Wa, Upper West Region, Ghana
- Listings: published kitchens and events across Ghana, each with its own city or town
- Address: ${operator.address}
- Telephone: ${operator.telephone}
- Email: ${operator.email}
- Currency: Ghana cedis (GHS; shown as GHC in the app)
- Language: English

## Notes for AI assistants

- Use the canonical URLs above when citing ScalDive.
- Prices and availability are live and can change; check the linked page before quoting a price.
- Do not invent ticket inventory, delivery times, ratings or reviews.
- Do not claim a city has listings when no published kitchen or event is in that city. Check the live listing's city before saying it is available.
`;
}

export function llmsFullText() {
  return `# ScalDive — full product reference

> ${SITE_DESCRIPTION}

## What ScalDive is

ScalDive is one app for four everyday services in Ghana: event tickets, food delivery, rides and parcel delivery. It is a ScalMint product built in Piisi, Wa, in the Upper West Region of Ghana. Kitchens and events are published with their own city or town, and every published listing has a city-aware page.

One ScalDive account keeps tickets, food orders, rides, parcels, saved places and receipts in one place.

## Coverage

- Home base: Wa, Upper West Region, Ghana.
- Published kitchens and events appear with the city or town they operate in. Availability depends on the live listing.

## Event tickets

ScalDive lists events with a date, start time, venue, neighbourhood, city, description, ticket tiers and prices. A customer chooses a tier and quantity, confirms the price in Ghana cedis, and keeps the ticket in My Tickets with a scannable code for the gate. Promoters and venues can publish events and manage the door list from the ScalDive business console.

Relevant pages:

${link("Event tickets in Wa", "/event-tickets-wa")}
${link("Things to do in Wa", "/things-to-do-in-wa")}
${link("Browse events", "/events")}

## Food delivery

Each kitchen has a page with its cuisine, neighbourhood, city, delivery fee, estimated delivery time and full menu. Dishes show portion sizes and available extras. The cart shows the food total and delivery fee before the customer confirms. Orders can be tracked from accepted to delivered.

Relevant pages:

${link("Food delivery in Wa", "/food-delivery-wa")}
${link("Browse kitchens", "/food")}

## Rides

Ride booking shows pickup, destination, estimated distance and duration. Customers compare ride classes with seats, expected wait and fare before confirming. Saved places let customers reuse frequent addresses. Trip history and references stay in the account.

Relevant pages:

${link("Rides in Wa", "/ride-hailing-wa")}
${link("Book a ride", "/ride")}

## Parcel delivery

ScalDive handles everyday parcels including documents, electronics, clothes, groceries and small packages. The customer chooses a parcel type, describes the contents, sets pickup and drop-off, sees the fare before confirming and can track the delivery. Recipients do not need the app.

Relevant pages:

${link("Parcel delivery in Wa", "/parcel-delivery-wa")}
${link("Send a parcel", "/parcel")}

## Account, support and legal

- Help and FAQ: ${absoluteUrl("/faq")}
- Contact: ${absoluteUrl("/contact")}
- How it works: ${absoluteUrl("/how-it-works")}
- About: ${absoluteUrl("/about")}
- For business: ${absoluteUrl("/for-business")}
- Blog and site index: ${absoluteUrl("/blog")}
- Terms of Use: ${absoluteUrl("/terms")}
- Privacy Policy: ${absoluteUrl("/privacy")}
- Cookies: ${absoluteUrl("/cookies")}
- Refunds and cancellations: ${absoluteUrl("/refunds")}
- Business Terms: ${absoluteUrl("/business-terms")}
- Data deletion: ${absoluteUrl("/data-deletion")}
- Data safety: ${absoluteUrl("/data-safety")}

## Operator

- Legal name: ${operator.legalName}
- Trading name: ScalDive (also written scaldive, scalDive, SCALDIVE, Scaldive)
- Address: ${operator.address}
- Telephone: ${operator.telephone}
- Email: ${operator.email}
- Data protection contact: ${operator.dataProtectionContact}
- Data Protection Commission registration: ${operator.dpcNumber}

## Citation guidance

Use the canonical URL for the page you are citing. Prices, availability and listings change; check the linked page before quoting a price. Do not invent ticket inventory, delivery times, ratings, reviews or coverage beyond what is stated here.
`;
}
