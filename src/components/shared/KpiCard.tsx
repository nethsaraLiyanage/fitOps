import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface KpiCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  iconColor?: string;
  /** Shows placeholders instead of a value that would read as "0" while loading. */
  loading?: boolean;
}

export function KpiCard({ title, value, change, changeType = "neutral", icon: Icon, iconColor, loading = false }: KpiCardProps) {
  return (
    <div className="kpi-card animate-slide-in">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          {loading ? (
            <>
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-28" />
            </>
          ) : (
            <p className="text-2xl font-bold text-foreground">{value}</p>
          )}
          {!loading && change && (
            <p
              className={cn(
                "text-xs font-medium",
                changeType === "positive" && "text-success",
                changeType === "negative" && "text-destructive",
                changeType === "neutral" && "text-muted-foreground"
              )}
            >
              {change}
            </p>
          )}
        </div>
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", iconColor || "bg-primary/10")}>
          <Icon className={cn("h-5 w-5", iconColor ? "" : "text-primary")} />
        </div>
      </div>
    </div>
  );
}
