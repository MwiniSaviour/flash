import type { LegalSection } from "@/components/legal/LegalPage";
import { operator } from "@/lib/legal/entity";

export type LegalDocument = {
  title: string;
  intro: string;
  sections: LegalSection[];
};

const operatorDetails: LegalSection = {
  heading: "Operator details",
  blocks: [
    {
      kind: "p",
      text: "The information below is provided in accordance with section 47 of the Electronic Transactions Act, 2008 (Act 772), as amended, which requires a supplier offering goods or services electronically to disclose its identity, contact details, prices, terms and consumer rights before a transaction is concluded.",
    },
    {
      kind: "table",
      rows: [
        ["Trading name", operator.tradingName],
        ["Legal name", operator.legalName],
        ["Legal status", operator.legalStatus],
        ["Registration", operator.registrationNumber],
        ["Data Protection Commission registration", operator.dpcNumber],
        ["Physical address", operator.address],
        ["Telephone", operator.telephone],
        ["Email", operator.email],
      ],
    },
  ],
};

export const termsOfUse: LegalDocument = {
  title: "Terms of Use",
  intro:
    "These Terms of Use govern your access to and use of the ScalDive website, mobile application and the services offered through them. By creating an account, placing a booking or otherwise using ScalDive, you agree to these Terms. If you do not agree, you must not use the Service.",
  sections: [
    {
      heading: "Acceptance and scope",
      blocks: [
        {
          kind: "p",
          text: "ScalDive is an electronic service for discovering and booking event tickets, ordering food, booking rides and sending parcels, together with the related tracking, bookings, notifications and account facilities. These Terms form a binding electronic contract between you and the operator of ScalDive. They are recognised and enforceable under the Electronic Transactions Act, 2008 (Act 772), as amended by the Cybersecurity Act, 2020 (Act 1038), which gives legal effect to electronic agreements and records.",
        },
        {
          kind: "p",
          text: "We may update these Terms from time to time. The current version is always the one published at this address with its effective date. Continued use of the Service after a change takes effect constitutes acceptance of the revised Terms.",
        },
      ],
    },
    operatorDetails,
    {
      heading: "Eligibility and your account",
      blocks: [
        {
          kind: "p",
          text: "You must be at least eighteen (18) years old and legally capable of entering into a contract to hold an account or place an order. You agree to provide accurate, current and complete information when you register, and to keep it updated. Your account is personal to you; you must not transfer it or permit another person to use your credentials.",
        },
        {
          kind: "p",
          text: "Authentication is provided by Clerk. You are responsible for maintaining the security of your password and verification codes and for all activity conducted through your account. Notify us promptly at " +
            operator.email +
            " if you suspect unauthorised access. We may suspend or close an account where it is used in breach of these Terms or where required by law.",
        },
      ],
    },
    {
      heading: "The services",
      blocks: [
        {
          kind: "p",
          text: "ScalDive provides a single interface for three consumer services and one delivery service:",
        },
        {
          kind: "list",
          items: [
            "Events — discovery of events and purchase or reservation of tickets, subject to the organiser's capacity, ticket tiers and conditions of admission.",
            "Food — selection of dishes from participating kitchens, with delivery, pick-up or dine-in fulfilment where offered, and distance-based delivery charges.",
            "Ride — booking of keke, taxi, trotro or private ride classes, with quoted fares, passenger limits and scheduled or immediate dispatch.",
            "Parcels — booking of a courier to collect and deliver a parcel using the pickup, drop-off, recipient and contents details you supply.",
            "Track, Bookings and notifications — status information, receipts, proof of booking, saved places and alerts about your transactions.",
          ],
        },
        {
          kind: "p",
          text: "Event organisers, kitchens and drivers are independent sellers. ScalDive facilitates discovery, booking, payment and tracking; it does not itself operate the venue, prepare the food or drive the vehicle unless expressly stated. Descriptions, images, prices, ratings and availability are provided by sellers or seeded demonstration data and are not guarantees of a particular outcome.",
        },
        {
          kind: "p",
          text: "Where a deployment is identified as a demonstration or prototype, all prices, ratings, references, bookings and confirmations shown are synthetic. No real service is supplied and no money is collected. This notice does not apply to a live deployment where a payment is actually processed.",
        },
      ],
    },
    {
      heading: "Bookings, confirmations and proof",
      blocks: [
        {
          kind: "p",
          text: "Selecting a service and completing checkout is an offer to book. A contract is formed when the booking is confirmed and a reference is issued, not when you first view a price or add an item to a basket. We may decline or cancel a booking where an item is unavailable, a tier has sold out, the details supplied are incomplete, payment fails, or dispatch cannot be arranged. Where payment has already been taken in such a case, the refund process in our Refunds & Cancellations policy applies.",
        },
        {
          kind: "p",
          text: "Each confirmed booking produces a proof carrying a scannable reference and the facts required by the venue, rider or recipient. Keep that proof available. You are responsible for supplying correct pick-up, drop-off, delivery and contact details; inaccurate information may delay or prevent fulfilment.",
        },
      ],
    },
    {
      heading: "Fees, payments and taxes",
      blocks: [
        {
          kind: "p",
          text: "The total amount payable, including delivery or service charges where applicable, is displayed before you confirm a booking. Prices are shown in Ghana cedis. Payments are processed by Paystack through its hosted checkout using Mobile Money, card or, where offered, cash on delivery. ScalDive does not store your card number or Mobile Money PIN. Transaction records are available in Transaction history in your account.",
        },
        {
          kind: "p",
          text: "You authorise us and Paystack to charge the payment method you select for the amount confirmed at checkout, including applicable commissions and statutory taxes. Seller payouts are administered through Paystack transfer recipients registered by the seller. You are responsible for any tax obligations that apply to you as a consumer or as a seller.",
        },
        {
          kind: "p",
          text: "Payment is treated as successful only after server-side verification against Paystack. If verification fails, the booking is not confirmed. Where a payment is recorded but the service is not fulfilled, you may request a review under the Refunds & Cancellations policy.",
        },
      ],
    },
    {
      heading: "Cancellations, changes and refunds",
      blocks: [
        {
          kind: "p",
          text: "You may cancel an eligible booking from the Track or Bookings screen. Cancelling a ride or parcel tells the dispatch engine to stand down the job; it does not by itself reverse a charge. The full procedure, including statutory cancellation rights under Act 772 and how to request a refund, is set out in our Refunds & Cancellations policy, which forms part of these Terms.",
        },
        {
          kind: "p",
          text: "Statutory rights are not displaced by any platform rule. Where Act 772 grants a right to cancel an electronic transaction, that right remains available, subject to the exceptions the Act permits for perishable goods, time-sensitive admissions and services already performed.",
        },
      ],
    },
    {
      heading: "Business users",
      blocks: [
        {
          kind: "p",
          text: "If you apply to run a kitchen, events or another business on ScalDive, the Business Terms published at this site apply in addition to these Terms. You must have the right to offer the goods or services you list and to process any customer data you receive. A business account does not authorise you to act on behalf of ScalDive.",
        },
      ],
    },
    {
      heading: "Acceptable use",
      blocks: [
        {
          kind: "p",
          text: "You must not use the Service to:",
        },
        {
          kind: "list",
          items: [
            "submit false, misleading, unlawful or defamatory content, including false venue, dish, ticket or parcel descriptions;",
            "infringe intellectual property rights, upload another person's image without authority, or impersonate another person;",
            "interfere with the operation of the Service, bypass access controls, scrape data, or attempt to gain unauthorised access to an account or system;",
            "use the Service for unlawful goods, unsafe food, prohibited parcels, fraud, money laundering or evasion of sanctions;",
            "send unsolicited electronic messages, spam, or harassment through any communication facility we provide; or",
            "circumvent fees, manipulate reviews or ratings, or create multiple accounts to defeat a restriction.",
          ],
        },
      ],
    },
    {
      heading: "Intellectual property",
      blocks: [
        {
          kind: "p",
          text: "The ScalDive name, the five-bar pulse mark, the interface and the original content of the Service are protected by copyright and related rights under the Copyright Act, 2005 (Act 690) and applicable law. You may use the Service for its intended purpose but may not copy, adapt, distribute or commercially exploit its content without written permission. You retain ownership of content you upload and grant us a limited licence to host, display and process it solely to provide the Service.",
        },
      ],
    },
    {
      heading: "Personal data",
      blocks: [
        {
          kind: "p",
          text: "We process personal data in accordance with the Data Protection Act, 2012 (Act 843) and Article 18(2) of the Constitution of the Republic of Ghana. The Privacy Policy explains what we collect, why, who receives it and how you may exercise your rights. By using the Service you acknowledge that your location, contact and transaction details are necessary to deliver a booking.",
        },
      ],
    },
    {
      heading: "Availability and liability",
      blocks: [
        {
          kind: "p",
          text: "We aim to keep the Service available and accurate but do not warrant uninterrupted operation, that a seller will perform, or that external conditions such as traffic, weather, venue decisions or network failures will not affect a booking. Nothing in these Terms excludes liability that cannot lawfully be excluded, including liability for fraud, death or personal injury caused by negligence, or any statutory consumer right. Subject to that, ScalDive is not liable for indirect or consequential loss, and our aggregate liability in relation to a booking is limited to the amount paid for that booking.",
        },
      ],
    },
    {
      heading: "Complaints and governing law",
      blocks: [
        {
          kind: "p",
          text: "Complain first to " +
            operator.email +
            ". Include your booking reference and the nature of the complaint. We will acknowledge promptly and aim to resolve the matter within thirty (30) days, or tell you in writing why a longer period is required. You may also complain to the Data Protection Commission where the complaint concerns personal data, or to any other regulator with jurisdiction under Ghanaian law.",
        },
        {
          kind: "p",
          text: "These Terms and any dispute arising out of them are governed by the laws of the Republic of Ghana. The courts of Ghana have exclusive jurisdiction, save where a statutory dispute-resolution body has jurisdiction under an applicable law.",
        },
      ],
    },
    {
      heading: "Contact",
      blocks: [
        {
          kind: "table",
          rows: [
            ["Email", operator.email],
            ["Telephone", operator.telephone],
            ["Address", operator.address],
          ],
        },
      ],
    },
  ],
};

export const privacyPolicy: LegalDocument = {
  title: "Privacy Policy",
  intro:
    "This Privacy Policy explains how ScalDive collects, uses, discloses and protects personal data when you use our website, mobile application and services. It is published in compliance with the Data Protection Act, 2012 (Act 843) of Ghana and the transparency obligations of the Electronic Transactions Act, 2008 (Act 772).",
  sections: [
    {
      heading: "Who we are",
      blocks: [
        {
          kind: "p",
          text: "ScalDive is a service operated for booking event tickets, food, rides and parcels. For the purposes of the Data Protection Act, 2012 (Act 843), the operator identified below is the data controller for personal data collected through the Service. Our Data Protection Supervisor contact is provided for requests and complaints.",
        },
        {
          kind: "table",
          rows: [
            ["Controller", operator.legalName + " (trading as ScalDive)"],
            ["Data Protection Commission registration", operator.dpcNumber],
            ["Address", operator.address],
            ["Email", operator.email],
            ["Telephone", operator.telephone],
            ["Data protection contact", operator.dataProtectionContact],
          ],
        },
        {
          kind: "p",
          text: "We are required to register with the Data Protection Commission of Ghana and to publish this Policy on every platform where the Service is offered. We maintain a record of processing activities and review this Policy when our practices change.",
        },
      ],
    },
    {
      heading: "Personal data we collect",
      blocks: [
        {
          kind: "p",
          text: "We collect only the data needed to provide the Service and to meet legal obligations:",
        },
        {
          kind: "list",
          items: [
            "Account and identity data: name, email address, password or verification code handled by Clerk, Google sign-in identifiers where you choose that option, profile photograph, and the role attached to your account.",
            "Contact and delivery data: telephone number for a rider or courier, delivery address, pick-up and drop-off addresses, saved places, and the name and telephone number of a parcel recipient.",
            "Location data: approximate city and, with your permission, precise device coordinates used to quote distance-based fares and identify nearby places. You can withdraw location permission at any time in your device settings.",
            "Booking and transaction data: tickets, orders, rides, parcels, passenger counts, parcel contents description, schedules, references, payment method, amounts, commission, payment status and transaction history.",
            "Business data: applications to run a kitchen or events, business description and neighbourhood, settlement details including the last four digits of an account, and seller payout records.",
            "Uploaded content: dish, poster and cover images, validated on our servers before being stored in Cloudinary.",
            "Device and communication data: push notification tokens (Web Push or Firebase Cloud Messaging), notification preferences and read status, the app identifier, and technical logs required for security and diagnostics.",
            "Correspondence: messages you send to support, sold-out ticket requests, and complaints.",
          ],
        },
        {
          kind: "p",
          text: "We do not ask for your card number, card security code or Mobile Money PIN inside ScalDive; those details are handled by Paystack. We do not knowingly collect special categories of personal data such as health, religious or biometric data.",
        },
      ],
    },
    {
      heading: "Why we process it and our lawful bases",
      blocks: [
        {
          kind: "table",
          rows: [
            ["Purpose", "Lawful basis"],
            ["Creating and securing your account; authenticating you", "Performance of a contract; legitimate interest in account security"],
            ["Taking and fulfilling ticket, food, ride and parcel bookings", "Performance of a contract"],
            ["Calculating fares, commissions and payouts", "Performance of a contract; legal obligation to keep records"],
            ["Sending service notifications you have enabled", "Consent, which you may withdraw"],
            ["Preventing fraud, abuse and security incidents", "Legitimate interest; legal obligation under the Cybersecurity Act, 2020"],
            ["Responding to support requests and complaints", "Performance of a contract; legitimate interest"],
            ["Meeting tax, accounting and regulatory obligations", "Legal obligation"],
          ],
        },
        {
          kind: "p",
          text: "Where we rely on consent, you may withdraw it without affecting processing already carried out. Where processing is necessary for a contract, failure to provide the required data may mean we cannot deliver the booking.",
        },
      ],
    },
    {
      heading: "How we collect personal data",
      blocks: [
        {
          kind: "p",
          text: "We collect data directly from you in forms and through your device; from authentication and payment providers when you sign in or pay; from the dispatch engine when a ride or parcel progresses; and from geocoding services when you search an address or permit precise location. Address searches are sent to an external geocoder, and results may be cached locally on your device to work offline.",
        },
      ],
    },
    {
      heading: "Who we share data with",
      blocks: [
        {
          kind: "p",
          text: "We do not sell personal data. We disclose it only to processors and counterparties needed to deliver the Service, under arrangements that require them to protect it:",
        },
        {
          kind: "table",
          rows: [
            ["Clerk", "Authentication, identity and account metadata"],
            ["Our database provider (PostgREST on our own VPS)", "Stored account, booking, payment, notification and business records"],
            ["Paystack", "Checkout, verification, refunds, bank/Mobile Money transfer recipients and payouts"],
            ["Cloudinary", "Storage and delivery of images you upload"],
            ["Photon / OpenStreetMap and OpenFreeMap", "Address search, reverse geocoding and map display"],
            ["Resend", "Transactional email"],
            ["Firebase Cloud Messaging and Web Push", "Delivery of notifications you have enabled"],
            ["Shared dispatch engine", "Ride and parcel job details, including contact name, telephone and locations"],
            ["Vercel", "Application hosting and delivery"],
            ["ScalMart superadmin console", "Restricted administrative oversight of platform operations"],
            ["Event organisers, kitchens and drivers", "Only the booking details needed to fulfil the service you purchased"],
          ],
        },
        {
          kind: "p",
          text: "Business users see customer names, email addresses, order or ticket details and spend in their console because they need that information to fulfil orders and admissions. They may use it only for that purpose and are separately bound by the Business Terms.",
        },
      ],
    },
    {
      heading: "Transfers outside Ghana",
      blocks: [
        {
          kind: "p",
          text: "Some processors store or process data outside Ghana. Section 30 of the Data Protection Act, 2012 requires a controller to satisfy itself that a processor outside Ghana is subject to adequate standards, and our registration declares the destinations to which data may be transferred. We require contractual and technical safeguards before such a transfer and review them periodically. You may request information about the relevant safeguards by writing to " +
            operator.email +
            ".",
        },
      ],
    },
    {
      heading: "How long we keep data",
      blocks: [
        {
          kind: "p",
          text: "We keep personal data for as long as it is needed for the purpose for which it was collected, including the life of your account and the period required for accounting, tax, dispute and statutory retention obligations. While an account is active, transaction records are retained for regulatory and evidentiary purposes. When data is no longer required, it is deleted or anonymised. You may request earlier deletion where the law permits, for example where consent has been withdrawn and no other basis applies.",
        },
      ],
    },
    {
      heading: "Security",
      blocks: [
        {
          kind: "p",
          text: "We apply technical and organisational measures appropriate to the risk, including server-only credential handling, restricted database access, signature verification of payment and identity webhooks, validation of uploaded files by content rather than declared type, limits on upload size, and access controls on administrative functions. No system is perfectly secure; we monitor for compromise and will notify the Data Protection Commission and affected persons where a breach requires it under section 31 of the Act.",
        },
      ],
    },
    {
      heading: "Your rights",
      blocks: [
        {
          kind: "p",
          text: "Under the Data Protection Act, 2012 and Article 18(2) of the Constitution, you have the right to:",
        },
        {
          kind: "list",
          items: [
            "be informed of what data is held about you and why;",
            "request access to your personal data and a description of its purposes and recipients;",
            "request correction of inaccurate, incomplete or misleading data;",
            "request deletion or object to processing where the law permits;",
            "withdraw consent for notification or location processing; and",
            "prevent the use of your data for direct marketing, and complain to the Data Protection Commission.",
          ],
        },
        {
          kind: "p",
          text: "To exercise a right, write to " +
            operator.email +
            " or use the data protection contact above. We may request information to verify your identity and will respond within a reasonable time. If we cannot resolve your complaint, you may complain to the Data Protection Commission, Information Services Department, Third Floor, Accra; info@dpc.gov.gh; +233 256 301 533.",
        },
      ],
    },
    {
      heading: "Cookies, local storage and notifications",
      blocks: [
        {
          kind: "p",
          text: "Our Cookie Policy explains the storage technologies used by the Service and how to manage them. Push notifications are sent only where you have enabled them and can be disabled in Notification preferences or your device settings. We do not send marketing messages without your consent, and every electronic message we send identifies the sender and provides a way to contact us.",
        },
      ],
    },
    {
      heading: "Deleting your data and your account",
      blocks: [
        {
          kind: "p",
          text: "You may delete your account from Settings in the app. Deleting the account removes your profile and the records linked to it that are not required to be kept by law. You may also submit a request through our published data deletion webpage at /data-deletion, or write to " +
            operator.email +
            ". We will verify the request, complete it within thirty (30) days unless a longer period is permitted by law, and tell you what has been removed. Records that must be retained for tax, payment dispute or statutory reasons are kept for that purpose only and are deleted when the retention period ends. Uploaded images held in Cloudinary can be removed on request.",
        },
        {
          kind: "p",
          text: "The data categories we collect, the purposes for which they are used, the third parties that receive them and our retention periods are also summarised on our Data Safety page at /data-safety for the convenience of app-store users.",
        },
      ],
    },
    {
      heading: "Children",
      blocks: [
        {
          kind: "p",
          text: "The Service is not directed at persons under eighteen (18) years of age and accounts require legal capacity. We do not knowingly collect personal data from children. If you believe a child has provided data, contact us and we will take appropriate steps to remove it.",
        },
      ],
    },
    {
      heading: "Changes to this Policy",
      blocks: [
        {
          kind: "p",
          text: "We will update this Policy when our processing changes or where required by law. The effective date at the top identifies the current version. Where a change materially affects your rights, we will take reasonable steps to notify you before it takes effect.",
        },
      ],
    },
  ],
};

export const cookiePolicy: LegalDocument = {
  title: "Cookie Policy",
  intro:
    "This policy explains the storage and similar technologies used by ScalDive, why they are used, and the choices available to you. It should be read together with our Privacy Policy.",
  sections: [
    {
      heading: "What we use",
      blocks: [
        {
          kind: "p",
          text: "ScalDive uses browser storage, device storage and notification registrations rather than advertising trackers. These technologies are used for the following purposes:",
        },
        {
          kind: "list",
          items: [
            "Essential operation — your food basket is kept in local storage so it survives a reload; authentication state is maintained by Clerk through secure session mechanisms.",
            "Preferences and performance — a local cache of recent place searches and approximate location allows address suggestions to work on poor connections; location data is cached only with your permission.",
            "Notifications — if you enable alerts, a Web Push subscription (an endpoint and keys) or a Firebase Cloud Messaging token is stored so service messages can be delivered to your device. This is a device registration, not a tracking cookie.",
            "Security and diagnostics — limited technical records are kept to detect abuse and maintain service reliability.",
          ],
        },
      ],
    },
    {
      heading: "Third-party technologies",
      blocks: [
        {
          kind: "p",
          text: "Clerk and Paystack may set their own cookies or use similar technologies when you sign in or complete a checkout. Those technologies are governed by the providers' own notices. We do not use third-party advertising cookies or sell browsing data.",
        },
      ],
    },
    {
      heading: "Managing your choices",
      blocks: [
        {
          kind: "p",
          text: "You can clear browser storage and cookies through your browser settings, revoke location permission in your device settings, and disable notifications in Notification preferences or your device settings. Clearing essential storage may remove your basket or require you to sign in again. Where a consent is required by law, we ask for it before the relevant technology is used.",
        },
      ],
    },
    {
      heading: "Changes and contact",
      blocks: [
        {
          kind: "p",
          text: "We will update this policy when our use of storage technologies changes. Questions may be sent to " +
            operator.email +
            ".",
        },
      ],
    },
  ],
};

export const refundsAndCancellations: LegalDocument = {
  title: "Refunds & Cancellations",
  intro:
    "This policy explains how to change or cancel a booking on ScalDive and how refunds are handled. It forms part of the Terms of Use and is written with regard to the consumer provisions of the Electronic Transactions Act, 2008 (Act 772), as amended.",
  sections: [
    {
      heading: "Statutory rights",
      blocks: [
        {
          kind: "p",
          text: "Sections 46 to 54 of Act 772 provide consumer protections for electronic transactions, including the right to be given prescribed information and, in defined circumstances, a period in which a transaction may be cancelled without penalty. Nothing in this policy removes or limits a right you have under that Act or any other Ghanaian law. Statutory exceptions, including for perishable food and time-sensitive services already supplied, apply where the law provides them.",
        },
      ],
    },
    {
      heading: "Cancelling a booking in the app",
      blocks: [
        {
          kind: "p",
          text: "Open the relevant delivery on the Track screen or the record on the Bookings screen, choose Cancel and confirm on the second prompt. A ride or parcel cancellation signals the dispatch engine to stand down the assigned job. The record is marked cancelled and the relevant screens are updated. Cancellation is not available once a service has been completed or where the seller has already begun performance in a way the law permits.",
        },
        {
          kind: "p",
          text: "If you cannot find a cancel control, or if you need to change details rather than cancel, contact " +
            operator.email +
            " with the booking reference.",
        },
      ],
    },
    {
      heading: "Event tickets",
      blocks: [
        {
          kind: "p",
          text: "Ticket sales are subject to the organiser's capacity, tier rules and closure times. Where a tier sells out or sales close before your payment is verified, the reservation is released and no charge is retained. After confirmation, admission conditions set by the organiser apply. Refund requests for a cancelled event or a material change to an event are reviewed against those conditions and your statutory rights.",
        },
      ],
    },
    {
      heading: "Food orders",
      blocks: [
        {
          kind: "p",
          text: "Food is prepared to order and is perishable. Once a kitchen has begun preparation, cancellation may not be possible without the kitchen's agreement. If an item is unavailable or an order cannot be delivered to the address supplied, we will contact you and arrange a refund or re-order as appropriate. Quality or missing-item complaints should be raised promptly with the reference and, where useful, a description of what was received.",
        },
      ],
    },
    {
      heading: "Rides and parcels",
      blocks: [
        {
          kind: "p",
          text: "A ride or parcel may be cancelled before a rider or courier is dispatched, or later where the provider permits. If we cannot hand a booking to dispatch, no charge is taken and the record is cancelled. If a job is cancelled after dispatch, any charge already taken is reviewed against the work performed and the applicable cancellation terms before a refund is approved.",
        },
      ],
    },
    {
      heading: "Failed or disputed payments",
      blocks: [
        {
          kind: "p",
          text: "A booking is confirmed only after server-side verification with Paystack. If verification fails, the booking is not fulfilled. A failed payment may appear as a pending authorisation with your provider; contact us if it remains unresolved. Where an amount has been debited twice, or where the amount charged differs from the amount confirmed, write to " +
            operator.email +
            " with the reference. We will verify the transaction with Paystack and arrange a correction where the charge is not due.",
        },
      ],
    },
    {
      heading: "How refunds are made",
      blocks: [
        {
          kind: "p",
          text: "Approved refunds are returned through the original payment channel where possible, using Paystack's refund facility. Refunds may take several business days to appear depending on your bank or Mobile Money provider. We do not charge a fee for processing a refund that is due to our error or to a failure of the service. Where a refund is disputed, we will give you the reasons in writing and explain how to escalate the matter.",
        },
      ],
    },
    {
      heading: "Escalation",
      blocks: [
        {
          kind: "p",
          text: "If you are not satisfied with the outcome, reply to " +
            operator.email +
            " marking the message 'Complaint' and include the reference. We aim to respond within thirty (30) days. You retain the right to seek redress from a regulator or court of competent jurisdiction under Ghanaian law.",
        },
      ],
    },
  ],
};

export const businessTerms: LegalDocument = {
  title: "Business Terms",
  intro:
    "These Business Terms apply to any kitchen, event organiser or other seller that applies for and uses a business console on ScalDive. They supplement the Terms of Use and the Privacy Policy.",
  sections: [
    {
      heading: "Application and verification",
      blocks: [
        {
          kind: "p",
          text: "To run a business on ScalDive you must submit the name, email, telephone number, neighbourhood and description of the business and provide accurate settlement details. We may verify the information, request further evidence, or decline an application. Approval is not a certification of the quality or legality of your goods or services.",
        },
        {
          kind: "p",
          text: "You confirm that you are authorised to represent the business, hold any licence required to trade in Ghana, and will comply with all laws that apply to your trade, including food safety, event licensing and tax obligations. The driver console is not part of the current service.",
        },
      ],
    },
    {
      heading: "Your console and content",
      blocks: [
        {
          kind: "p",
          text: "The kitchen console provides order management, dish and storefront editing, customers, and payments; the events console provides ticket types, events, attendees, requests and payments. You are responsible for the accuracy of listings, prices, availability, images and descriptions, and for keeping them current. You may upload only images you own or have the right to use; uploads are validated by content and size on our servers before being stored in Cloudinary.",
        },
        {
          kind: "p",
          text: "You grant ScalDive a licence to host, display and distribute your content for the purpose of operating and promoting the Service. You remain responsible for claims made in your content and must not misrepresent prices, quantities, ingredients, venue details or ticket terms.",
        },
      ],
    },
    {
      heading: "Orders, tickets and fulfilment",
      blocks: [
        {
          kind: "p",
          text: "You must fulfil accepted orders and admissions on the terms displayed to the customer, including preparation times, delivery windows and ticket conditions. You must notify us promptly where an item is unavailable, an event is changed, or you cannot fulfil a booking. Customers may see your business name, contact and storefront information alongside their booking.",
        },
        {
          kind: "p",
          text: "You are responsible for the safety and quality of the food you prepare, the conduct of your staff, and compliance of your venue or event with applicable law. ScalDive may suspend a listing where it receives substantiated complaints or where continuation would create legal or safety risk.",
        },
      ],
    },
    {
      heading: "Commissions, payments and settlement",
      blocks: [
        {
          kind: "p",
          text: "ScalDive acts as the merchant of record for customer payments. Platform commissions, delivery fees and any per-attendee charge for free events are calculated when a booking is made and are disclosed in the checkout or your console. Seller payouts are made through Paystack to the bank or Mobile Money recipient you register. Only the last four digits of an account number are retained on our platform; full details are handled by Paystack.",
        },
        {
          kind: "p",
          text: "Payouts are released when the relevant conditions are met: ticket sales on confirmation, and food, ride or parcel sales on delivery confirmation or dispatch completion. Where a customer dispute or chargeback is open, we may hold or reverse the associated payout in accordance with applicable law and Paystack's processes. You are responsible for declaring and paying your own taxes.",
        },
      ],
    },
    {
      heading: "Customer data",
      blocks: [
        {
          kind: "p",
          text: "Your console exposes customer names, email addresses, order or ticket details and spend so you can fulfil transactions. You may use that data only for the transaction and for purposes for which you have a lawful basis. You must not sell it, use it for unsolicited marketing without consent, or process it in a way inconsistent with the Data Protection Act, 2012 (Act 843). Where you determine the purposes of processing for your own business, you are responsible for your own privacy notice and compliance.",
        },
      ],
    },
    {
      heading: "Suspension and termination",
      blocks: [
        {
          kind: "p",
          text: "We may suspend or terminate business access where you breach these Terms, submit false information, create safety or legal risk, or fail to meet settlement obligations. Where practicable we will give notice and an opportunity to remedy. Amounts properly due for completed transactions remain payable, and outstanding disputes are handled under the Refunds & Cancellations policy.",
        },
      ],
    },
    {
      heading: "Liability and disputes",
      blocks: [
        {
          kind: "p",
          text: "Nothing in these Terms excludes liability that cannot lawfully be excluded. Subject to that, ScalDive is not liable for indirect loss arising from your business operations. Disputes are governed by the laws of Ghana and may be raised first with " +
            operator.email +
            ".",
        },
      ],
    },
  ],
};

export const dataDeletion: LegalDocument = {
  title: "Data Deletion Request",
  intro:
    "This page explains how to delete your ScalDive account and the personal data associated with it. It is provided as the data deletion contact point for the ScalDive application on Google Play.",
  sections: [
    {
      heading: "Delete your account in the app",
      blocks: [
        {
          kind: "p",
          text: "Open Profile, then Settings, then Delete account. You will be asked to confirm. Once confirmed, your account is deleted and you are signed out. This is the fastest way to remove your profile and the bookings, saved places, tokens and messages linked to it.",
        },
      ],
    },
    {
      heading: "Request deletion through this page",
      blocks: [
        {
          kind: "p",
          text: "If you cannot access the app, send a deletion request by email to " +
            operator.email +
            " with the subject 'Data deletion request'. Include the email address used for the account and, if you have it, your account reference. We may ask for information reasonably needed to verify that the account is yours; we will not ask for a password, PIN or card number.",
        },
        {
          kind: "p",
          text: "You may also call the Data Protection Supervisor on " +
            operator.telephone +
            " during working hours. Written requests are preferred because they give us a clear record of what you want removed.",
        },
      ],
    },
    {
      heading: "What we delete",
      blocks: [
        {
          kind: "p",
          text: "We remove your profile, name, email, saved places, delivery and pickup addresses, booking and ticket records, notification tokens and preferences, support messages, and uploaded images associated with your account. We instruct our processors to remove corresponding copies where deletion is possible.",
        },
        {
          kind: "p",
          text: "Payment, tax and dispute records held by Paystack are retained for the statutory periods that apply to that provider. We remove the records held in our own systems when the account is deleted. Deleting an account does not cancel a statutory obligation or an unresolved transaction.",
        },
      ],
    },
    {
      heading: "Timeline and confirmation",
      blocks: [
        {
          kind: "p",
          text: "We acknowledge requests promptly and complete verified deletion within thirty (30) days, unless Ghanaian law permits a longer period. We will confirm by email what was removed and, where anything was retained, state the reason and retention period. If you are not satisfied with the outcome you may complain to the Data Protection Commission at info@dpc.gov.gh or +233 256 301 533.",
        },
      ],
    },
    {
      heading: "Contact",
      blocks: [
        {
          kind: "table",
          rows: [
            ["Operator", operator.legalName + " (trading as ScalDive)"],
            ["Address", operator.address],
            ["Email", operator.email],
            ["Telephone / DPS", operator.telephone],
            ["DPC registration", operator.dpcNumber],
          ],
        },
      ],
    },
  ],
};

export const dataSafety: LegalDocument = {
  title: "Data Safety",
  intro:
    "This page summarises the personal data handled by the ScalDive mobile application, the purposes for which it is used, and the safeguards applied. It accompanies the declarations made to Google Play and does not replace the Privacy Policy.",
  sections: [
    {
      heading: "Data we collect and why",
      blocks: [
        {
          kind: "table",
          rows: [
            ["Name and email", "Account creation, authentication and confirmation of bookings"],
            ["Telephone number", "Contact between a rider or courier and the customer"],
            ["Delivery and pickup addresses", "Fulfilment of food, ride and parcel bookings"],
            ["Precise location (with permission)", "Distance-based fares and nearby place suggestions"],
            ["Bookings and transaction history", "Fulfilment, receipts, refunds and statutory records"],
            ["Payment method choice", "Routing payment through Paystack; no card number is collected in the app"],
            ["Notification token and preferences", "Sending service alerts you have enabled"],
            ["Uploaded images", "Business storefront, dish and event poster display"],
          ],
        },
      ],
    },
    {
      heading: "Sharing",
      blocks: [
        {
          kind: "p",
          text: "Data is shared with service providers that operate the app — Clerk, our database provider, Paystack, Cloudinary, Resend, Firebase Cloud Messaging, Web Push, the shared dispatch engine, geocoding and map providers, and Vercel — and with the seller that fulfils a booking. We do not sell personal data and we do not use it for advertising or share it with data brokers.",
        },
      ],
    },
    {
      heading: "Security and retention",
      blocks: [
        {
          kind: "p",
          text: "Data in transit is encrypted using HTTPS. Credentials stay on the server, payment details are handled by Paystack, and uploaded files are validated on the server. Data is kept for as long as the account is active and for the statutory period that applies to transaction records. You may delete your account in Settings or request deletion through /data-deletion.",
        },
      ],
    },
    {
      heading: "Your choices",
      blocks: [
        {
          kind: "p",
          text: "Location permission and notifications can be turned off in device or app settings. You may access, correct or object to processing by contacting " +
            operator.email +
            ". Full details, including your rights under the Data Protection Act, 2012 (Act 843), are in the Privacy Policy.",
        },
      ],
    },
  ],
};

export const LEGAL_DOCUMENTS: Record<string, LegalDocument> = {
  terms: termsOfUse,
  privacy: privacyPolicy,
  cookies: cookiePolicy,
  refunds: refundsAndCancellations,
  "business-terms": businessTerms,
  "data-deletion": dataDeletion,
  "data-safety": dataSafety,
};
