import { KeyboardEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  /**
   * Makes the header a sort toggle. `true` sorts on the row's `key` field; a function supplies the value to sort
   * on, for a column that renders something other than a plain field (a date, a count).
   */
  sortable?: boolean | ((row: T) => string | number | null | undefined);
}

type Sort = { key: string; direction: "asc" | "desc" };

const isEmpty = (value: unknown) => value == null || value === "";

const compare = (a: unknown, b: unknown) =>
  typeof a === "number" && typeof b === "number"
    ? a - b
    : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  onRowClick?: (row: T) => void;
  /** Shows placeholder rows instead of "No data" while the first load is in flight. */
  loading?: boolean;
  emptyMessage?: string;
  /** Accessible name for a clickable row, e.g. the member's name. */
  rowLabel?: (row: T) => string;
  /** Rows per page. Lists used to render every row at once, which got unwieldy as a gym grew. */
  pageSize?: number;
}

const SKELETON_ROWS = 4;

/** Rows keyed by their id when they have one, so React doesn't reuse a row's state for a different record. */
const rowKey = (row: object, index: number) => {
  const id = (row as { id?: unknown }).id;
  return typeof id === "string" || typeof id === "number" ? id : index;
};

export function DataTable<T extends object>({
  columns,
  data,
  onRowClick,
  loading = false,
  emptyMessage = "No data available",
  rowLabel,
  pageSize = 10,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<Sort | null>(null);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    if (!sort) return data;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sortable) return data;
    const value = (row: T) =>
      typeof column.sortable === "function" ? column.sortable(row) : (row as Record<string, unknown>)[column.key];
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...data].sort((a, b) => {
      const [va, vb] = [value(a), value(b)];
      // Empty values ("Never" serviced, no supplier) stay at the bottom whichever way the column is ordered.
      if (isEmpty(va) || isEmpty(vb)) return Number(isEmpty(va)) - Number(isEmpty(vb));
      return compare(va, vb) * sign;
    });
  }, [data, columns, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  // A narrower search or a deleted row can leave the current page past the end.
  useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1);
  }, [page, pageCount]);
  const current = Math.min(page, pageCount - 1);
  const visible = sorted.slice(current * pageSize, (current + 1) * pageSize);

  const toggleSort = (key: string) => {
    setSort((prev) => (prev?.key !== key ? { key, direction: "asc" } : prev.direction === "asc" ? { key, direction: "desc" } : null));
    setPage(0);
  };

  const activate = (event: KeyboardEvent, row: T) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick?.(row);
    }
  };

  return (
    // Scrolls sideways on narrow screens instead of clipping the right-hand columns.
    <div className="glass-card overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="border-border hover:bg-transparent">
            {columns.map((col) => {
              const active = sort?.key === col.key ? sort.direction : null;
              const SortIcon = active === "asc" ? ArrowUp : active === "desc" ? ArrowDown : ArrowUpDown;
              return (
                <TableHead
                  key={col.key}
                  aria-sort={active === "asc" ? "ascending" : active === "desc" ? "descending" : col.sortable ? "none" : undefined}
                  className="text-muted-foreground font-medium text-xs uppercase tracking-wider whitespace-nowrap"
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                    >
                      {col.label}
                      <SortIcon className={cn("h-3.5 w-3.5", active ? "text-foreground" : "opacity-50")} aria-hidden />
                    </button>
                  ) : (
                    col.label
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody aria-busy={loading}>
          {loading && data.length === 0 ? (
            Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <TableRow key={`skeleton-${i}`} className="border-border hover:bg-transparent">
                {columns.map((col) => (
                  <TableCell key={col.key}>
                    <Skeleton className="h-4 w-full max-w-[160px]" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            visible.map((row, i) => (
              <TableRow
                key={rowKey(row, current * pageSize + i)}
                className={cn("table-row-hover border-border", onRowClick && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
                // Reachable and operable from the keyboard when the row opens something.
                {...(onRowClick
                  ? {
                      onClick: () => onRowClick(row),
                      onKeyDown: (event: KeyboardEvent) => activate(event, row),
                      tabIndex: 0,
                      role: "button",
                      "aria-label": rowLabel?.(row),
                    }
                  : {})}
              >
                {columns.map((col) => (
                  // One line per cell: on a phone the table scrolls sideways rather than wrapping "+1 555-0101" over three lines.
                  <TableCell key={col.key} className="text-sm text-foreground whitespace-nowrap">
                    {col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as ReactNode)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      {sorted.length > pageSize && (
        <nav aria-label="Table pages" className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
          <p className="text-muted-foreground">
            {current * pageSize + 1}–{Math.min((current + 1) * pageSize, sorted.length)} of {sorted.length}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Button>
            <span className="text-muted-foreground tabular-nums">
              {current + 1} / {pageCount}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={current >= pageCount - 1}
              onClick={() => setPage(current + 1)}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
