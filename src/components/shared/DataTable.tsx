import { KeyboardEvent, ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  onRowClick?: (row: T) => void;
  /** Shows placeholder rows instead of "No data" while the first load is in flight. */
  loading?: boolean;
  emptyMessage?: string;
  /** Accessible name for a clickable row, e.g. the member's name. */
  rowLabel?: (row: T) => string;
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
}: DataTableProps<T>) {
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
            {columns.map((col) => (
              <TableHead key={col.key} className="text-muted-foreground font-medium text-xs uppercase tracking-wider whitespace-nowrap">
                {col.label}
              </TableHead>
            ))}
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
            data.map((row, i) => (
              <TableRow
                key={rowKey(row, i)}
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
                  <TableCell key={col.key} className="text-sm text-foreground">
                    {col.render ? col.render(row) : ((row as Record<string, unknown>)[col.key] as ReactNode)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
