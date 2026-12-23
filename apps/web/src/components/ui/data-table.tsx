import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

/**
 * SPEC-0017-ADD-002 / SPEC-0009: shared list table (FRONTEND_DESIGN_SYSTEM_STANDARD §6 and §8).
 * A thin wrapper on TanStack Table in server mode: the server sorts and pages, this renders a card
 * with an optional toolbar, sortable headers with aria-sort, hover rows that open the record, skeleton
 * rows while loading, and a footer with the range in a live region and Previous / Next page buttons.
 */
export type SortState = { id: string; desc: boolean };

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
  align?: "left" | "right";
  /** Classes for both the header and body cells of this column (e.g. a width). */
  className?: string;
};

export type DataTablePagination = { page: number; pageSize: number; total: number; noun: string; onPageChange: (page: number) => void };

export function DataTable<T>({
  label,
  columns,
  rows,
  getRowId,
  sort,
  onSortChange,
  onRowClick,
  loading = false,
  empty,
  toolbar,
  pagination,
  selectedId,
}: {
  /** Accessible name of the table. */
  label: string;
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  getRowId: (row: T) => string;
  sort?: SortState;
  onSortChange?: (sort: SortState) => void;
  /** Whole-row click. Clicks on a link, button or form control inside the row keep their own action. */
  onRowClick?: (row: T) => void;
  loading?: boolean;
  /** Shown in place of the table when there are no rows and nothing is loading. */
  empty?: ReactNode;
  toolbar?: ReactNode;
  pagination?: DataTablePagination;
  /** Row id to highlight, e.g. the record open in a side panel. */
  selectedId?: string;
}) {
  const defs = useMemo<Array<ColumnDef<T>>>(
    () => columns.map((c) => ({ id: c.id, header: c.header, cell: (ctx) => c.cell(ctx.row.original) })),
    [columns],
  );
  const table = useReactTable({ data: rows, columns: defs, getCoreRowModel: getCoreRowModel(), getRowId, manualSorting: true, manualPagination: true });
  const byId = new Map(columns.map((c) => [c.id, c]));

  const rowClick = (row: T) => (event: MouseEvent<HTMLTableRowElement>) => {
    if (!onRowClick) return;
    if ((event.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
    onRowClick(row);
  };

  const showEmpty = !loading && rows.length === 0;
  const scrollRef = useRef<HTMLDivElement>(null);
  const moreRight = useScrollsRight(scrollRef, rows.length, showEmpty);

  return (
    <div data-slot="data-table" className="overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-subtle">
      {toolbar ? <div className="flex flex-col gap-3 border-b border-border px-4 py-3">{toolbar}</div> : null}
      {showEmpty ? (
        <div className="px-4 py-8">{empty}</div>
      ) : (
        <div className="relative">
        <div ref={scrollRef} className="overflow-x-auto">
          <table aria-label={label} aria-busy={loading || undefined} className="w-full text-left text-table font-table">
            <thead className="bg-muted/50 text-label font-label text-muted-foreground">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const col = byId.get(header.column.id)!;
                    const active = sort?.id === col.id;
                    const ariaSort = col.sortable ? (active ? (sort!.desc ? "descending" : "ascending") : "none") : undefined;
                    const Icon = active ? (sort!.desc ? ArrowDown : ArrowUp) : ArrowUpDown;
                    return (
                      <th key={header.id} scope="col" aria-sort={ariaSort} className={cn("whitespace-nowrap px-3 py-2.5 font-label first:pl-4 last:pr-4", col.align === "right" && "text-right", col.className)}>
                        {col.sortable && onSortChange ? (
                          <button
                            type="button"
                            className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "text-foreground")}
                            onClick={() => onSortChange({ id: col.id, desc: active ? !sort!.desc : false })}
                          >
                            {col.header}
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {loading && rows.length === 0
                ? Array.from({ length: 5 }, (_, i) => (
                    <tr key={`skeleton-${i}`} className="border-t border-border">
                      {columns.map((c) => (
                        <td key={c.id} className={cn("px-3 py-3 first:pl-4 last:pr-4", c.className)}>
                          <Skeleton className="h-4 w-full max-w-[12rem]" />
                        </td>
                      ))}
                    </tr>
                  ))
                : table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={rowClick(row.original)}
                      data-state={selectedId === row.id ? "selected" : undefined}
                      className={cn(
                        "border-t border-border transition-colors duration-[var(--motion-duration-hover)]",
                        onRowClick && "cursor-pointer hover:bg-accent/40",
                        selectedId === row.id && "bg-primary/5 shadow-[inset_3px_0_0_var(--color-primary)] hover:bg-primary/10",
                        loading && "opacity-60",
                      )}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const col = byId.get(cell.column.id)!;
                        return (
                          <td key={cell.id} className={cn("px-3 py-2.5 align-middle first:pl-4 last:pr-4", col.align === "right" && "text-right tabular-nums", col.className)}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        {/* Tablet widths: a soft fade on the right edge when more columns are off to the side. */}
        {moreRight ? <div data-testid="table-more-right" aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-card to-transparent" /> : null}
        </div>
      )}
      {pagination && pagination.total > 0 ? <Pager {...pagination} /> : null}
    </div>
  );
}

/** True while the scroll box has more content off its right edge. */
function useScrollsRight(ref: RefObject<HTMLDivElement | null>, rowCount: number, empty: boolean): boolean {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) { setMore(false); return; }
    const check = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(check) : null;
    observer?.observe(el);
    if (el.firstElementChild) observer?.observe(el.firstElementChild);
    return () => { el.removeEventListener("scroll", check); observer?.disconnect(); };
  }, [ref, rowCount, empty]);
  return more;
}

function Pager({ page, pageSize, total, noun, onPageChange }: DataTablePagination) {
  const pages = Math.max(Math.ceil(total / pageSize), 1);
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-label font-label text-muted-foreground">
      <span role="status" aria-live="polite">Showing {from}–{to} of {total} {noun}</span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden="true" />Previous
        </Button>
        <span className="px-2 tabular-nums">Page {page} of {pages}</span>
        <Button variant="ghost" size="sm" aria-label="Next page" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next<ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
