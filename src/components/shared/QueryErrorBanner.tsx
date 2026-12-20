import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type RetryableQuery = { isError: boolean; refetch: () => unknown };

/**
 * Says so when a page's data failed to load. Without it a failed request looked like an empty gym: "0 members",
 * "All stocked", "All working".
 */
export function QueryErrorBanner({ queries }: { queries: RetryableQuery[] }) {
  const failed = queries.filter((q) => q.isError);
  if (failed.length === 0) return null;

  return (
    <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3">
      <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
      <p className="flex-1 text-sm text-foreground">
        Some data couldn't be loaded, so what's shown may be incomplete. Check your connection and try again.
      </p>
      <Button size="sm" variant="outline" className="gap-2" onClick={() => failed.forEach((q) => q.refetch())}>
        <RotateCw className="h-4 w-4" aria-hidden /> Retry
      </Button>
    </div>
  );
}
