import { cn } from "@/lib/utils";

type Status =
  | "active"
  | "expired"
  | "warning"
  | "maintenance"
  | "broken"
  | "low"
  | "critical"
  | "working"
  | "paid"
  | "pending"
  | "overdue"
  | "scheduled"
  | "completed"
  | "cancelled";

const statusConfig: Record<Status, { label: string; className: string }> = {
  active: { label: "Active", className: "status-active" },
  working: { label: "Working", className: "status-active" },
  expired: { label: "Expired", className: "status-critical" },
  warning: { label: "Warning", className: "status-warning" },
  maintenance: { label: "Maintenance", className: "status-warning" },
  broken: { label: "Broken", className: "status-critical" },
  low: { label: "Low Stock", className: "status-warning" },
  critical: { label: "Critical", className: "status-critical" },
  paid: { label: "Paid", className: "status-active" },
  pending: { label: "Pending", className: "status-warning" },
  overdue: { label: "Overdue", className: "status-critical" },
  scheduled: { label: "Scheduled", className: "status-info" },
  completed: { label: "Completed", className: "status-active" },
  cancelled: { label: "Cancelled", className: "status-critical" },
};

/** An unrecognised status (say, a new one added server-side) renders as itself rather than crashing the page. */
const fallback = (status: string) => ({ label: status.charAt(0).toUpperCase() + status.slice(1), className: "bg-muted text-muted-foreground" });

export function StatusBadge({ status }: { status: Status | (string & {}) }) {
  const config = statusConfig[status as Status] ?? fallback(status);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", config.className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {config.label}
    </span>
  );
}
