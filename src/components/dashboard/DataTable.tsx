"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { Icon } from "@/components/flash/Icon";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export type TableColumn = {
  label: string;
  className?: string;
  /** On phone cards, let this cell span the full width instead of one column. */
  mobileFull?: boolean;
};

export type TableRow = {
  id: string;
  cells: ReactNode[];
  /** Plain text used by the search box. */
  search: string;
  /** The value the filter menu matches against. */
  filterValue?: string;
  /** Values in column order, used by the CSV export. */
  export?: (string | number)[];
  /** Shown beneath the row when it is expanded. */
  details?: ReactNode;
  actions?: ReactNode;
};

/** A consistent action button, used inside the row menu and as a toolbar button. */
export function TableButton({
  children,
  onClick,
  tone = "neutral",
  disabled = false,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "neutral" | "primary" | "danger";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold transition disabled:opacity-50 lg:h-8 lg:rounded-[9px] lg:px-2.5 lg:text-[12px]",
        tone === "primary" && "bg-brand-solid text-white hover:bg-brand-solid-hover",
        tone === "danger" && "bg-danger-soft text-danger-ink hover:bg-danger/15",
        tone === "neutral" && "border border-line bg-surface text-ink hover:border-line-strong",
        className,
      )}
    >
      {children}
    </button>
  );
}

function downloadCsv(filename: string, columns: TableColumn[], rows: TableRow[]) {
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
  const lines = [columns.map((column) => escape(column.label)).join(",")];

  for (const row of rows) {
    if (row.export) lines.push(row.export.map(escape).join(","));
  }

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * The console data table.
 *
 * One framed panel with its title and tools in the header. Rows open to show
 * the full record; the trailing menu holds the actions that change it. Search,
 * filter and export work on plain values supplied by the owning table, so the
 * component holds no entity knowledge.
 */
export function DataTable({
  id,
  title,
  columns,
  rows,
  empty,
  description,
  action,
}: {
  id?: string;
  title: string;
  columns: TableColumn[];
  rows: TableRow[];
  empty: string;
  description?: string;
  action?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(null), []);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (filterRef.current && !filterRef.current.contains(target)) {
        setFilterOpen(false);
      }
    };

    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const options = useMemo(
    () => [...new Set(rows.map((row) => row.filterValue).filter(Boolean) as string[])],
    [rows],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesQuery = !needle || row.search.toLowerCase().includes(needle);
      const matchesFilter = !filter || row.filterValue === filter;
      return matchesQuery && matchesFilter;
    });
  }, [rows, query, filter]);

  const toggle = (rowId: string) => setExpanded((current) => (current === rowId ? null : rowId));
  const colSpan = columns.length + (rows.some((row) => row.actions) ? 1 : 0);

  return (
    <section id={id} className="scroll-mt-5">
      {description ? (
        <p className="mb-3 text-[13px] leading-snug text-muted">{description}</p>
      ) : null}

      <div className="overflow-hidden rounded-[16px] border border-line/90 bg-surface">
        <div className="flex flex-col gap-3 border-b border-line/80 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-[15px] font-bold tracking-[-0.015em] text-ink">{title}</h2>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {action ? (
              <div className="w-full [&>button]:w-full sm:w-auto sm:[&>button]:w-auto">
                {action}
              </div>
            ) : null}
            <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-line bg-paper px-3 focus-within:border-brand/50 lg:h-9 lg:w-[210px] lg:flex-none">
              <Icon name="search" size={15} className="shrink-0 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                aria-label={`Search ${title}`}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none"
              />
            </div>

            <div className="relative" ref={filterRef}>
              <button
                type="button"
                onClick={() => setFilterOpen((open) => !open)}
                aria-label="Filter rows"
                aria-expanded={filterOpen}
                className={cn(
                  "grid h-11 w-11 place-items-center rounded-[10px] border transition lg:h-9 lg:w-9",
                  filter
                    ? "border-brand/40 bg-brand-soft text-brand-ink"
                    : "border-line bg-paper text-icon-idle hover:border-line-strong",
                )}
              >
                <Icon name="filter" size={16} />
              </button>

              {filterOpen ? (
                <div className="absolute right-0 top-12 z-20 w-44 rounded-[12px] border border-line bg-surface p-1.5 shadow-raised">
                  <button
                    type="button"
                    onClick={() => {
                      setFilter(null);
                      setFilterOpen(false);
                    }}
                    className="flex min-h-11 w-full items-center rounded-[9px] px-3 py-2.5 text-left text-[13px] font-semibold text-ink hover:bg-surface-2"
                  >
                    All
                  </button>
                  {options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setFilter(option);
                        setFilterOpen(false);
                      }}
                      className="flex min-h-11 w-full items-center rounded-[9px] px-3 py-2.5 text-left text-[13px] text-ink-soft hover:bg-surface-2"
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => downloadCsv(title.toLowerCase().replace(/\s+/g, "-"), columns, visible)}
              aria-label={`Export ${title}`}
              className="grid h-11 w-11 place-items-center rounded-[10px] border border-line bg-paper text-icon-idle transition hover:border-line-strong lg:h-9 lg:w-9"
            >
              <Icon name="download" size={16} />
            </button>
          </div>
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line/80 bg-paper/40">
                {columns.map((column) => (
                  <th
                    key={column.label}
                    className={cn(
                      "px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted",
                      column.className,
                    )}
                  >
                    {column.label}
                  </th>
                ))}
                {rows.some((row) => row.actions) ? (
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                    Action
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <FragmentRow
                  key={row.id}
                  row={row}
                  expanded={expanded === row.id}
                  onToggle={() => toggle(row.id)}
                  menuOpen={menuOpen === row.id}
                  onMenu={() => setMenuOpen((current) => (current === row.id ? null : row.id))}
                  onCloseMenu={closeMenu}
                  colSpan={colSpan}
                />
              ))}
            </tbody>
          </table>
        </div>

        {visible.length ? (
          <div className="divide-y divide-line/60 lg:hidden">
            {visible.map((row) => (
              <MobileRow
                key={row.id}
                row={row}
                columns={columns}
                expanded={expanded === row.id}
                onToggle={() => toggle(row.id)}
              />
            ))}
          </div>
        ) : (
          <p className="px-4 py-8 text-center text-[13px] text-muted">{empty}</p>
        )}
      </div>
    </section>
  );
}

function MobileRow({
  row,
  columns,
  expanded,
  onToggle,
}: {
  row: TableRow;
  columns: TableColumn[];
  expanded: boolean;
  onToggle: () => void;
}) {
  const hasDetails = Boolean(row.details);

  return (
    <article className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 text-[14px] leading-snug text-ink">
          {row.cells[0] ?? null}
        </div>
        {hasDetails ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-label={expanded ? "Hide details" : "Show details"}
            title={expanded ? "Hide details" : "Show details"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-muted transition hover:border-line-strong hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <Icon
              name="chevron-down"
              size={17}
              className={cn("transition-transform", expanded && "rotate-180")}
            />
          </button>
        ) : null}
      </div>

      {row.cells.length > 1 ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
          {row.cells.slice(1).map((cell, index) => {
            const column = columns[index + 1];

            return (
              <div
                key={index}
                className={cn("min-w-0", column?.mobileFull && "col-span-2")}
              >
                <dt className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                  {column?.label ?? ""}
                </dt>
                <dd className="mt-1 break-words text-[13px] text-ink-soft">{cell}</dd>
              </div>
            );
          })}
        </dl>
      ) : null}

      {expanded && row.details ? (
        <div className="mt-3 rounded-[12px] border border-line/70 bg-paper/60 p-3">
          {row.details}
        </div>
      ) : null}

      {row.actions ? (
        <div className="mt-3 flex flex-wrap gap-2 [&>*]:min-w-0 [&>*]:flex-1">
          {row.actions}
        </div>
      ) : null}
    </article>
  );
}

function FragmentRow({
  row,
  expanded,
  onToggle,
  menuOpen,
  onMenu,
  onCloseMenu,
  colSpan,
}: {
  row: TableRow;
  expanded: boolean;
  onToggle: () => void;
  menuOpen: boolean;
  onMenu: () => void;
  onCloseMenu: () => void;
  colSpan: number;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onToggle();
          }
        }}
        tabIndex={0}
        aria-expanded={expanded}
        className={cn(
          "cursor-pointer border-b border-line/60 transition-colors last:border-b-0 hover:bg-paper/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
          expanded && "bg-paper/70",
        )}
      >
        {row.cells.map((cell, index) => (
          <td key={index} className="px-4 py-3.5 align-middle text-[13px] text-ink-soft">
            {cell}
          </td>
        ))}
        {row.actions ? (
          <td className="px-4 py-3.5 text-right" onClick={(event) => event.stopPropagation()}>
            <RowActionsMenu
              actions={row.actions}
              open={menuOpen}
              onToggle={onMenu}
              onClose={onCloseMenu}
            />
          </td>
        ) : null}
      </tr>

      {expanded && row.details ? (
        <tr className="border-b border-line/60 bg-paper/50 last:border-b-0">
          <td colSpan={colSpan} className="px-4 py-4">
            {row.details}
          </td>
        </tr>
      ) : null}
    </>
  );
}

/**
 * The row action menu lives in a portal so the table's rounded, scrollable
 * frame cannot clip it. It is positioned against the trigger and flips above
 * the trigger when there is not enough room below.
 */
function RowActionsMenu({
  actions,
  open,
  onToggle,
  onClose,
}: {
  actions: ReactNode;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const rect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (
      rect.bottom < 0 ||
      rect.top > viewportHeight ||
      rect.right < 0 ||
      rect.left > viewportWidth
    ) {
      onClose();
      return;
    }

    const menuWidth = menuRect.width || 120;
    const menuHeight = menuRect.height;
    const maxLeft = Math.max(margin, viewportWidth - menuWidth - margin);
    const left = Math.min(Math.max(rect.right - menuWidth, margin), maxLeft);

    let top = rect.bottom + gap;
    if (top + menuHeight > viewportHeight - margin) {
      const above = rect.top - gap - menuHeight;
      top = above >= margin ? above : Math.max(margin, viewportHeight - menuHeight - margin);
    }

    setPosition({ top, left });
  }, [onClose]);

  useIsomorphicLayoutEffect(() => {
    if (!open) return;

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      triggerRef.current?.focus();
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setPosition(null);
          onToggle();
        }}
        aria-label="Row actions"
        aria-expanded={open}
        aria-haspopup="true"
        className="grid h-8 w-8 place-items-center rounded-[9px] text-muted transition hover:bg-surface-2 hover:text-ink"
      >
        <Icon name="more" size={17} />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              data-row-actions-menu
              style={{
                top: position?.top ?? 0,
                left: position?.left ?? 0,
                visibility: position ? "visible" : "hidden",
              }}
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("button:not(:disabled), a")) {
                  onClose();
                }
              }}
              className="fixed z-40 flex min-w-[120px] max-w-[calc(100vw-16px)] flex-col gap-1 rounded-[12px] border border-line bg-surface p-1.5 shadow-raised"
            >
              {actions}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** A compact definition list used inside expanded rows. */
export function DetailGrid({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            {item.label}
          </dt>
          <dd className="mt-1 text-[13px] text-ink-soft">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
