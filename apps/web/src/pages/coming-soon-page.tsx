import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/page-heading";

/** Placeholder only — never presented as a working feature (restriction in FE-0.3A's brief). */
export function ComingSoonPage({ title, plannedPhase }: { title: string; plannedPhase?: string }) {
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
        />
      </div>
    </div>
  );
}
