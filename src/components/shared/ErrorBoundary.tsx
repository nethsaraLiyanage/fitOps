import { Component, ErrorInfo, ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

type BoundaryProps = { children: ReactNode };
type BoundaryState = { error: Error | null };

/** Catches a render crash so one broken page shows a recovery card instead of blanking the whole app. */
class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page crashed", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div role="alert" className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="glass-card max-w-md w-full p-6 text-center space-y-4">
          <AlertTriangle className="h-8 w-8 mx-auto text-warning" aria-hidden />
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-foreground">Something went wrong on this page</h1>
            <p className="text-sm text-muted-foreground">Your data is safe. Try again, or go back to the dashboard.</p>
          </div>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={() => this.setState({ error: null })}>
              Try again
            </Button>
            <Button onClick={() => window.location.assign("/")}>Dashboard</Button>
          </div>
        </div>
      </div>
    );
  }
}

/** Resets on navigation, so leaving a crashed page clears the error. */
export function ErrorBoundary({ children }: BoundaryProps) {
  const { pathname } = useLocation();
  return <Boundary key={pathname}>{children}</Boundary>;
}
