import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useActivityQuery } from "@/components/activity/use-activity";
import { activityStyle, relativeTime } from "@/components/activity/activity-data";
import { cn } from "@/lib/utils";

const SEEN_KEY = "fitops.notifications.seenAt";

const readSeenAt = () => {
  try {
    return window.localStorage.getItem(SEEN_KEY) ?? "";
  } catch {
    return "";
  }
};

/**
 * The latest activity, with entries newer than the last time this browser opened the menu counted as unread.
 * It used to list three hard-coded notifications under a fixed "2" badge.
 */
export function NotificationsMenu() {
  const { data: entries = [] } = useActivityQuery();
  const [seenAt, setSeenAt] = useState(readSeenAt);
  const navigate = useNavigate();

  // ISO timestamps compare correctly as strings.
  const unread = entries.filter((e) => e.createdAt > seenAt).length;

  const markSeen = (open: boolean) => {
    if (!open || entries.length === 0) return;
    const newest = entries[0].createdAt;
    setSeenAt(newest);
    try {
      window.localStorage.setItem(SEEN_KEY, newest);
    } catch {
      // Unread counts just won't survive a reload.
    }
  };

  return (
    <DropdownMenu onOpenChange={markSeen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-muted-foreground hover:text-foreground"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-alert text-[11px] font-bold flex items-center justify-center text-alert-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-popover border-border">
        <DropdownMenuLabel className="text-foreground">Recent activity</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {entries.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nothing yet.</p>
        ) : (
          entries.map((entry) => {
            const { icon: Icon, color } = activityStyle(entry.type);
            const isNew = entry.createdAt > seenAt;
            return (
              <DropdownMenuItem key={entry.id} className="flex items-start gap-3 py-2.5 cursor-default">
                <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", color)} aria-hidden />
                <div className="flex-1 min-w-0">
                  <p className={cn("text-sm", isNew ? "text-foreground font-medium" : "text-foreground/90")}>{entry.text}</p>
                  <p className="text-xs text-muted-foreground">{relativeTime(entry.createdAt)}</p>
                </div>
              </DropdownMenuItem>
            );
          })
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="justify-center text-sm text-primary cursor-pointer" onSelect={() => navigate("/")}>
          View dashboard
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
