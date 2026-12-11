import type { LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/page-heading";

/**
 * Placeholder only — never presented as a working feature (restriction in FE-0.3A's brief).
 *
 * FE-DS.2C: `icon` is the module's own nav icon (nav-config.ts's `NavItem.icon` — already
 * Lucide, no new icon library), passed through to EmptyState's new `icon` badge — an "accurate
 * module description" tied to the real module rather than a generic placeholder graphic, and
 * without inventing new illustration artwork no one has approved for these modules.
 */
export function ComingSoonPage({
  title,
  plannedPhase,
  icon,
}: {
  title: string;
  plannedPhase?: string;
  icon?: LucideIcon;
}) {
  return (
    <div>
      <PageHeading title={title} />
      <div className="mt-4">
        <EmptyState
          title="Not available yet"
          description={
            plannedPhase
              ? `This module is planned for sprint ${plannedPhase}.`
              : "This module is planned for a future sprint."
          }
          icon={icon}
        />
      </div>
    </div>
  );
}
