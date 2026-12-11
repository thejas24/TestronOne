import { Component, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Last-resort rendering boundary for an unexpected error — not a replacement for each
 * page's own loading/empty/error states (section 10/EmptyState), which handle expected API
 * errors (401/403/404) explicitly instead of falling through to here.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="m-6 rounded-md border border-danger-border/30 bg-danger-surface p-6">
          <p className="text-sm font-medium text-danger-foreground">Something went wrong.</p>
          <p className="mt-1 text-sm text-neutral-600">Reload the page and try again.</p>
        </div>
      );
    }
    return this.props.children;
  }
}
