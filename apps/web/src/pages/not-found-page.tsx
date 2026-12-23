import { Link } from "react-router";
import { Lock, SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

/** Catch-all for unknown addresses, replacing React Router's developer error screen. Inside
 *  the protected shell, so a signed-out visitor is sent to sign-in first, as for any page. */
export function NotFoundPage() {
  return (
    <div className="mt-8">
      <EmptyState
        icon={SearchX}
        headingLevel={1}
        title="Page not found"
        description="This address does not match any page. It may have been mistyped, or the page may have moved."
      />
      <div className="mt-4 flex justify-center">
        <Button asChild>
          <Link to="/">Back to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}

/** CHG-000057: shown in place of a page the user's role or modules do not include (ModuleRoute),
 *  instead of a silent jump to the Dashboard. Says nothing about what the page holds. */
export function NoAccessPage() {
  return (
    <div className="mt-8">
      <EmptyState
        icon={Lock}
        headingLevel={1}
        title="You do not have access to this page"
        description="Your role or access does not include it. Ask an Admin if you need it."
      />
      <div className="mt-4 flex justify-center">
        <Button asChild>
          <Link to="/">Back to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
