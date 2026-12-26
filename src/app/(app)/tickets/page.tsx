import type { Metadata } from "next";

import { ProfilePageHeader } from "@/components/dashboard/ProfilePageHeader";
import { TicketRow } from "@/components/tickets/TicketRow";
import { NoData } from "@/components/flash/NoData";
import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { publicReads } from "@/lib/flash/public-reads";
import { listPurchasedEvents, listTickets } from "@/lib/flash/repository";

export const metadata: Metadata = { title: "My tickets" };

export default async function TicketsPage() {
  if (!(await publicReads.currentUser())) {
    return (
      <SignInPrompt
        title="Sign in to see your tickets"
        body="Your event passes and their gate codes live behind your account."
      />
    );
  }

  const [tickets, events] = await Promise.all([listTickets(), listPurchasedEvents()]);

  return (
    <>
      <ProfilePageHeader
        title="My tickets"
        subtitle="Your event passes and their confirmation status."
      />

      <section className="mt-5 px-5">
        {tickets.length ? (
          <ul className="space-y-2.5">
            {tickets.map((ticket) => {
              const event = events.find((entry) => entry.id === ticket.eventId);
              if (!event) return null;
              return (
                <li key={ticket.id}>
                  <TicketRow ticket={ticket} event={event} />
                </li>
              );
            })}
          </ul>
        ) : (
          <NoData
            message="You have no tickets yet. Find an event and get a pass."
            action="Browse events"
            href="/events"
          />
        )}
      </section>
    </>
  );
}
