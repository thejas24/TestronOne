import { Link } from "react-router";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

/** Catch-all for unknown addresses, replacing React Router's developer error screen. Inside
 *  the protected shell, so a signed-out visitor is sent to sign-in first, as for any page. */
export function NotFoundPage() {
  return (
    <div className="mt-8">
      <EmptyState
        icon={SearchX}
        title="Page not found"
        description="This address does not match any page. It may have been mistyped, or the page may have moved."
      />
      <div className="mt-4 flex justify-center">
        <Button asChild>
          <Link to="/">Back to dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
