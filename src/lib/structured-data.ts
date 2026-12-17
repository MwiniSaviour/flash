import type { Event, Restaurant } from "@/lib/flash/types";
import { operator } from "@/lib/legal/entity";
import {
  BRAND_NAME_VARIANTS,
  SITE_DESCRIPTION,
  SITE_LEGAL_NAME,
  SITE_NAME,
  absoluteUrl,
} from "@/lib/seo";

type SchemaNode = Record<string, unknown>;

const REGION_BY_CITY: Record<string, string> = {
  Wa: "Upper West",
  Accra: "Greater Accra",
};

function regionFor(city: string) {
  return REGION_BY_CITY[city] ?? "Ghana";
}

export function organizationNode(): SchemaNode {
  return {
    "@type": "Organization",
    "@id": `${absoluteUrl("/")}#organization`,
    name: SITE_NAME,
    legalName: SITE_LEGAL_NAME,
    alternateName: [...BRAND_NAME_VARIANTS.filter((v) => v !== SITE_NAME), "ScalDive by ScalMint", SITE_LEGAL_NAME],
    url: absoluteUrl("/"),
    logo: absoluteUrl("/icon.svg"),
    image: absoluteUrl("/og-image.png"),
    description: SITE_DESCRIPTION,
    foundingLocation: {
      "@type": "Place",
      name: "Wa, Ghana",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: operator.address,
      addressLocality: "Wa",
      addressRegion: "Upper West",
      addressCountry: "GH",
    },
    areaServed: [
      { "@type": "City", name: "Wa" },
      { "@type": "AdministrativeArea", name: "Upper West Region" },
      { "@type": "Country", name: "Ghana" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      telephone: operator.telephone,
      email: operator.email,
      areaServed: "GH",
      availableLanguage: ["English"],
    },
    brand: {
      "@type": "Brand",
      name: SITE_NAME,
      alternateName: BRAND_NAME_VARIANTS.filter((v) => v !== SITE_NAME),
    },
  };
}

export function websiteNode(): SchemaNode {
  return {
    "@type": "WebSite",
    "@id": `${absoluteUrl("/")}#website`,
    name: SITE_NAME,
    alternateName: [...BRAND_NAME_VARIANTS.filter((v) => v !== SITE_NAME), "ScalDive by ScalMint"],
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    inLanguage: "en-GH",
    publisher: { "@id": `${absoluteUrl("/")}#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function webApplicationNode(): SchemaNode {
  return {
    "@type": "WebApplication",
    "@id": `${absoluteUrl("/")}#app`,
    name: SITE_NAME,
    alternateName: [...BRAND_NAME_VARIANTS.filter((v) => v !== SITE_NAME), "ScalDive by ScalMint"],
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web, Android",
    browserRequirements: "Requires JavaScript",
    inLanguage: "en-GH",
    provider: { "@id": `${absoluteUrl("/")}#organization` },
    featureList: [
      "Event tickets",
      "Food delivery",
      "Rides",
      "Parcel delivery",
      "Saved places and booking history",
    ],
  };
}

export function siteNavigationNode(): SchemaNode {
  const items = [
    ["Event tickets", "/events"],
    ["Food delivery", "/food"],
    ["Rides", "/ride"],
    ["Parcel delivery", "/parcel"],
    ["ScalDive in Wa", "/wa"],
    ["About ScalDive", "/about"],
    ["Help and FAQ", "/faq"],
  ] as const;

  return {
    "@type": "SiteNavigationElement",
    "@id": `${absoluteUrl("/")}#navigation`,
    name: "ScalDive main navigation",
    hasPart: items.map(([name, path]) => ({
      "@type": "SiteNavigationElement",
      name,
      url: absoluteUrl(path),
    })),
  };
}

export function breadcrumbNode(items: { name: string; path: string }[]): SchemaNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function webPageNode({
  name,
  description,
  path,
  type = "WebPage",
}: {
  name: string;
  description: string;
  path: string;
  type?: "WebPage" | "AboutPage" | "ContactPage" | "FAQPage" | "CollectionPage";
}): SchemaNode {
  return {
    "@type": type,
    "@id": `${absoluteUrl(path)}#webpage`,
    url: absoluteUrl(path),
    name,
    description,
    inLanguage: "en-GH",
    isPartOf: { "@id": `${absoluteUrl("/")}#website` },
    about: { "@id": `${absoluteUrl("/")}#organization` },
  };
}

export function eventNode(event: Event): SchemaNode {
  return {
    "@type": "Event",
    "@id": `${absoluteUrl(`/events/${event.slug}`)}#event`,
    name: event.title,
    description: event.description,
    url: absoluteUrl(`/events/${event.slug}`),
    image: absoluteUrl(event.image.src),
    startDate: `${event.date}T${event.startTime}:00+00:00`,
    endDate: `${event.date}T${event.endTime}:00+00:00`,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: event.venue,
      address: {
        "@type": "PostalAddress",
        addressLocality: event.neighbourhood,
        addressRegion: regionFor(event.city),
        addressCountry: "GH",
      },
    },
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/events/${event.slug}`),
      priceCurrency: "GHS",
      lowPrice: event.priceFrom,
      availability: "https://schema.org/InStock",
      seller: { "@id": `${absoluteUrl("/")}#organization` },
    },
    organizer: { "@id": `${absoluteUrl("/")}#organization` },
    inLanguage: "en-GH",
  };
}

export function restaurantNode(restaurant: Restaurant): SchemaNode {
  return {
    "@type": "Restaurant",
    "@id": `${absoluteUrl(`/food/${restaurant.slug}`)}#restaurant`,
    name: restaurant.name,
    description: restaurant.tagline,
    url: absoluteUrl(`/food/${restaurant.slug}`),
    image: absoluteUrl(restaurant.image.src),
    servesCuisine: [restaurant.cuisine],
    hasMenu: absoluteUrl(`/food/${restaurant.slug}`),
    address: {
      "@type": "PostalAddress",
      addressLocality: restaurant.neighbourhood,
      addressRegion: "Greater Accra",
      addressCountry: "GH",
    },
    inLanguage: "en-GH",
  };
}

export function serviceNode({
  name,
  description,
  path,
  serviceType,
}: {
  name: string;
  description: string;
  path: string;
  serviceType: string;
}): SchemaNode {
  return {
    "@type": "Service",
    "@id": `${absoluteUrl(path)}#service`,
    name,
    description,
    serviceType,
    url: absoluteUrl(path),
    provider: { "@id": `${absoluteUrl("/")}#organization` },
    areaServed: [
      { "@type": "City", name: "Wa" },
      { "@type": "AdministrativeArea", name: "Upper West Region" },
      { "@type": "Country", name: "Ghana" },
    ],
    availableChannel: {
      "@type": "ServiceChannel",
      serviceUrl: absoluteUrl(path),
      servicePhone: operator.telephone,
      availableLanguage: "English",
    },
  };
}

export function faqNode(items: { question: string; answer: string }[]): SchemaNode {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function collectionNode({
  name,
  description,
  path,
  items,
}: {
  name: string;
  description: string;
  path: string;
  items: { name: string; path: string }[];
}): SchemaNode {
  return {
    "@type": "CollectionPage",
    "@id": `${absoluteUrl(path)}#collection`,
    url: absoluteUrl(path),
    name,
    description,
    inLanguage: "en-GH",
    isPartOf: { "@id": `${absoluteUrl("/")}#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: absoluteUrl(item.path),
      })),
    },
  };
}
