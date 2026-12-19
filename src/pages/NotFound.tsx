import { Link, useLocation } from "react-router-dom";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Shown inside the app shell, so the sidebar is still there to navigate away with. */
const NotFound = () => {
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="glass-card max-w-md w-full p-8 text-center space-y-4">
        <Compass className="h-10 w-10 mx-auto text-muted-foreground" aria-hidden />
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-foreground">Page not found</h1>
          <p className="text-sm text-muted-foreground">
            Nothing lives at <span className="font-mono">{pathname}</span>.
          </p>
        </div>
        <Button asChild>
          <Link to="/">Back to the dashboard</Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
