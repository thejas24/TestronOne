import { useQuery } from "@tanstack/react-query";
import { fetchHealth } from "@/api/health";
import { useSession } from "@/context/session-context";
import { StatusBadge } from "@/components/ui/status-badge";
import { LoadingState } from "@/components/ui/empty-state";

/**
 * FE-0.2 foundation verification surface only — proves the /api proxy, session context and
 * design tokens work end-to-end. Not a business page; no lead/quotation/report content
 * belongs here (restriction: "No complete business module pages").
 */
export function HomePage() {
  const health = useQuery({ queryKey: ["health"], queryFn: ({ signal }) => fetchHealth(signal) });
  const session = useSession();

  return (
    <main className="mx-auto max-w-xl p-8">
      <div className="flex items-center gap-2">
        <img src="/testron-logo.svg" alt="Testron" className="h-6 w-6" />
        <h1 className="text-lg font-semibold text-neutral-800">Testron ONE — editable frontend foundation</h1>
      </div>
      <p className="mt-1 text-sm text-neutral-600">Port 5174. FE-0.2 verification surface.</p>

      <section className="mt-6 space-y-2">
        <h2 className="text-sm font-medium text-neutral-800">Backend connectivity</h2>
        {health.isLoading ? (
          <LoadingState label="Checking /api/health…" />
        ) : health.isError ? (
          <StatusBadge tone="danger">Unreachable</StatusBadge>
        ) : (
          <StatusBadge tone={health.data?.ok ? "success" : "warning"}>
            {health.data?.ok ? "Healthy" : "Degraded"}
          </StatusBadge>
        )}
      </section>

      <section className="mt-6 space-y-2">
        <h2 className="text-sm font-medium text-neutral-800">Session</h2>
        {session.isLoading ? (
          <LoadingState label="Checking session…" />
        ) : session.isAuthenticated ? (
          <StatusBadge tone="info">Signed in as {session.user?.email}</StatusBadge>
        ) : (
          <StatusBadge tone="neutral">Not signed in</StatusBadge>
        )}
      </section>
    </main>
  );
}
