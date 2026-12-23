import { useState } from "react";
import { ChevronDown, Building2 } from "lucide-react";
import { useSession } from "@/context/session-context";
import { ApiError } from "@/api/errors";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { notify } from "@/lib/notify";

/**
 * Closes the FE-0.3A gap tracked in BACKLOG.md (the recovered frontend's entity switcher
 * hides itself entirely when no entity is selected) — this component always renders,
 * regardless of session.activeEntityId, session.entities.length, or a prior failed switch.
 * It never substitutes another entity on its own: a failed PATCH /api/auth/entity only shows
 * an inline error and leaves the current (possibly absent) selection exactly as it was.
 */
export function EntitySelector() {
  const session = useSession();
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  const activeEntity = session.entities.find((entity) => entity.id === session.activeEntityId);

  if (session.entities.length === 0) {
    return (
      <div role="status" className="flex items-center gap-1.5 rounded-md border border-warning-border/30 bg-warning-surface px-2.5 py-1 text-label font-label text-warning-foreground">
        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
        No entity access configured
      </div>
    );
  }

  async function handleSelect(entityId: number) {
    if (entityId === session.activeEntityId) return;
    setError(null);
    setSwitching(true);
    try {
      await session.switchEntity(entityId);
      // FE-DS.2B: the only user-facing feedback for a successful switch before this was the
      // header label silently updating — easy to miss. Fired only after switchEntity's own
      // await resolves (never optimistically), and there was no pre-existing inline success
      // message here to duplicate (see the inline `error` state below, which is unchanged).
      const switched = session.entities.find((entity) => entity.id === entityId);
      notify.success("Switched workspace", switched ? switched.name : undefined);
    } catch (err) {
      // Backend rejection (revoked grant, inactive entity, etc.) — surfaced as-is, current
      // selection is left untouched. Never fall back to picking a different entity here.
      setError(err instanceof ApiError ? err.message : "Could not switch entity.");
    } finally {
      setSwitching(false);
    }
  }

  const label = activeEntity ? activeEntity.name : session.activeEntityId ? "Unavailable entity selected" : "Select an entity";

  if (!session.canSwitchEntity && session.entities.length === 1) {
    return (
      // Same width limit as the switcher below, so a long entity name cannot push the user menu
      // off a phone screen (review 2026-12-23).
      <div className="flex max-w-[9rem] items-center gap-1.5 px-2.5 py-1 text-label font-label text-muted-foreground sm:max-w-none">
        <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate" title={label}>{label}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu
        trigger={
          <span className="flex max-w-[9rem] items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-label font-label text-foreground transition-colors duration-[var(--motion-duration-hover)] hover:bg-accent/60 sm:max-w-none">
            <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {/* `title` keeps the full entity name reachable when `truncate` clips it on the
                sm:max-w-none-less (mobile-width) trigger. */}
            <span className="truncate" title={switching ? undefined : label}>
              {switching ? "Switching…" : label}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </span>
        }
      >
        {session.entities.map((entity) => (
          <DropdownMenuItem key={entity.id} onSelect={() => handleSelect(entity.id)} disabled={switching}>
            {entity.name}
            {entity.id === session.activeEntityId ? " (current)" : ""}
          </DropdownMenuItem>
        ))}
      </DropdownMenu>
      {error ? <p role="alert" className="text-label font-label text-danger-foreground">{error}</p> : null}
    </div>
  );
}
