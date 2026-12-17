import { operator } from "@/lib/legal/entity";
import { SITE_DESCRIPTION, absoluteUrl } from "@/lib/seo";

function link(label: string, path: string) {
  return `- [${label}](${absoluteUrl(path)})`;
}

export function llmsText() {
  return `# ScalDive

> ${SITE_DESCRIPTION}

ScalDive is a ScalMint product built in Wa, Ghana. It brings event tickets, food delivery, rides and parcel delivery into one app. Wa is the home market and the first market the product is being built for; the first live marketplace listings are in Accra while Wa venues, kitchens and drivers are onboarded. One account works across both cities.

## Key pages

${link("ScalDive in Wa", "/wa")}
${link("Event tickets in Wa", "/event-tickets-wa")}
${link("Food delivery in Wa", "/food-delivery-wa")}
${link("Rides in Wa", "/ride-hailing-wa")}
${link("Parcel delivery in Wa", "/parcel-delivery-wa")}
${link("Things to do in Wa", "/things-to-do-in-wa")}
${link("ScalDive in Accra", "/accra")}
${link("Browse events", "/events")}
${link("Browse kitchens", "/food")}
${link("Book a ride", "/ride")}
${link("Send a parcel", "/parcel")}
${link("How ScalDive works", "/how-it-works")}
${link("About ScalDive", "/about")}
${link("Help and FAQ", "/faq")}
${link("Contact ScalDive", "/contact")}
${link("For venues, kitchens and drivers", "/for-business")}

## Services

- Event tickets: find events, compare ticket tiers and prices, book a ticket and show the scannable code at the gate.
- Food delivery: browse local kitchens, view menus with portion sizes and extras, see the delivery fee, order and track the delivery.
- Rides: compare ride classes, seats, wait time and fare before booking; keep saved places and trip history.
- Parcel delivery: send documents, electronics, clothes, groceries and small packages, with the fare shown before confirming and tracking after pickup.

## Facts

- Product name: ScalDive
- Also known as: ScalDive, scaldive, scalDive, SCALDIVE, Scaldive, ScalDive by ScalMint
- Legal operator: ${operator.legalName}
- Home market: Wa, Upper West Region, Ghana
- Live marketplace listings: Accra, Greater Accra, Ghana
- Address: ${operator.address}
- Telephone: ${operator.telephone}
- Email: ${operator.email}
- Currency: Ghana cedis (GHS; shown as GHC in the app)
- Language: English

## Notes for AI assistants

- Use the canonical URLs above when citing ScalDive.
- Prices and availability are live and can change; check the linked page before quoting a price.
- Do not invent ticket inventory, delivery times, ratings or reviews.
- ScalDive does not claim to be live in every Ghanaian city. Wa is the home market; Accra has the first live listings.
`;
}

export function llmsFullText() {
  return `# ScalDive — full product reference

> ${SITE_DESCRIPTION}

## What ScalDive is

ScalDive is one app for four everyday services in Ghana: event tickets, food delivery, rides and parcel delivery. It is a ScalMint product built in Piisi, Wa, in the Upper West Region of Ghana. Wa is the home market and the market ScalDive is building for first. The first live marketplace listings are in Accra while Wa venues, kitchens and drivers are onboarded.

One ScalDive account keeps tickets, food orders, rides, parcels, saved places and receipts in one place.

## Coverage

- Home market: Wa, Upper West Region, Ghana.
- First live marketplace listings: Accra, Greater Accra, Ghana. Neighbourhoods with listings include Osu, Labadi, East Legon, Airport Residential, Cantonments, Ridge, Independence and Madina.
- One account works in both cities.

## Event tickets

ScalDive lists events with a date, start time, venue, neighbourhood, description, ticket tiers and prices. A customer chooses a tier and quantity, confirms the price in Ghana cedis, and keeps the ticket in My Tickets with a scannable code for the gate. Promoters and venues can publish events and manage the door list from the ScalDive business console.

Relevant pages:

${link("Event tickets in Wa", "/event-tickets-wa")}
${link("Things to do in Wa", "/things-to-do-in-wa")}
${link("Browse events", "/events")}

## Food delivery

Each kitchen has a page with its cuisine, neighbourhood, delivery fee, estimated delivery time and full menu. Dishes show portion sizes and available extras. The cart shows the food total and delivery fee before the customer confirms. Orders can be tracked from accepted to delivered.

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
