import { Icon, type IconName } from "@/components/flash/Icon";
import { cn } from "@/lib/utils";

export type KpiCard = {
  label: string;
  value: string;
  icon: IconName;
  tone?: "brand" | "success" | "warning" | "neutral";
  note?: string;
  /** A real comparison, shown as an up/down delta in the card corner. */
  delta?: { value: string; direction: "up" | "down" };
};

const TONES: Record<NonNullable<KpiCard["tone"]>, string> = {
  brand: "bg-brand-soft text-brand-ink",
  success: "bg-success-soft text-success-ink",
  warning: "bg-warning-soft text-warning",
  neutral: "bg-surface-2 text-icon-idle",
};

/**
 * The console's key figures.
 *
 * The card anatomy follows the admin reference — icon tile, large number,
 * label — in ScalDive's own paper/surface tokens. There is no trend arrow unless
 * a real comparison exists; a note fills that corner with a fact instead.
 */
export function KpiCards({ cards }: { cards: KpiCard[] }) {
  return (
    <section
      aria-label="Key figures"
      className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4"
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="min-w-0 rounded-[16px] border border-line/90 bg-surface p-3.5 sm:p-4"
        >
          <span
            className={cn(
              "grid h-8 w-8 place-items-center rounded-[10px] sm:h-9 sm:w-9 sm:rounded-[11px]",
              TONES[card.tone ?? "neutral"],
            )}
          >
            <Icon name={card.icon} size={16} className="sm:size-[18px]" />
          </span>

          <p className="mt-3 break-words text-[19px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums sm:mt-4 sm:text-[22px] lg:text-[26px]">
            {card.value}
          </p>

          <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
            <p className="min-w-0 text-[11.5px] font-medium leading-snug text-muted sm:text-[12.5px]">
              {card.label}
            </p>
            {card.delta ? (
              <p
                className={`shrink-0 text-[10.5px] font-bold sm:text-[11px] ${
                  card.delta.direction === "up" ? "text-success-ink" : "text-danger-ink"
                }`}
              >
                {card.delta.direction === "up" ? "↑" : "↓"} {card.delta.value}
              </p>
            ) : card.note ? (
              <p className="shrink-0 text-[10.5px] font-semibold text-muted-soft sm:text-[11px]">
                {card.note}
              </p>
            ) : null}
          </div>
        </div>
      ))}
    </section>
  );
}
