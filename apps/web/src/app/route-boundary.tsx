/**
 * FE-DS.2C.1/.7: shared loading and chunk-load-error presentation for every lazily-loaded
 * route. Deliberately scoped PER ROUTE (not the app-wide `AppErrorBoundary` in error-
 * boundary.tsx, which stays as the last-resort catch-all for an unexpected render error) so a
 * single failed dynamic import — e.g. a stale deployed chunk hash after a redeploy, or a
 * flaky network request — shows a retry affordance in place of just that route's content,
 * rather than blanking the entire application.
 */
import { Component, type ReactNode } from "react";
import { LoadingState } from "@/components/ui/empty-state";

export function RouteFallback({ label }: { label: string }) {
  return <LoadingState label={label} />;
}

type Props = { children: ReactNode };
type State = { failed: boolean };

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" className="m-6 rounded-md border border-destructive/30 bg-destructive/5 p-6">
          <p className="text-table font-table font-medium text-destructive">Could not load this page.</p>
          <p className="mt-1 text-table font-table text-muted-foreground">
            This can happen after an update. Reload the page and try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 rounded-md bg-primary px-3 py-1.5 text-button font-button text-primary-foreground hover:bg-primary/90"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
