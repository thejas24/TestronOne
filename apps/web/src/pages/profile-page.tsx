import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { ROLE_LABELS, MODULE_LABELS } from "@testron/shared";
import { apiRequest } from "@/api/http";
import { ApiError } from "@/api/errors";
import { SESSION_QUERY_KEY, useSession } from "@/context/session-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeading } from "@/components/ui/card";
import { PageHeading } from "@/components/ui/page-heading";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import type { SessionUser } from "@testron/shared";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  jobTitle: z.string().trim().max(255).optional(),
});
type Form = z.infer<typeof schema>;

/**
 * Only `name` and `jobTitle` are sent — the only self-profile fields
 * `apps/api/src/routes/auth.ts`'s `profileSchema` accepts besides a password change. Email,
 * role, account status, entity assignments and module grants have no self-service write path
 * on the backend, so they are rendered read-only here rather than as inert-looking inputs.
 * There is no `phone` field on the `User` model (prisma/schema.prisma) — not shown, not
 * invented.
 *
 * FE-DS.2C: widened from a single `max-w-2xl` column (672px, read narrow and left-floating on
 * any normal desktop width) to a two-column `lg:grid-cols-[minmax(0,1fr)_20rem]` layout —
 * personal information (the only editable content) stays the wide primary column, account
 * information and security move into a narrower secondary column alongside it, so the page uses
 * the available width instead of stacking three same-width cards straight down a narrow strip.
 * Below `lg` it falls back to a single stacked column, same order as before this sprint. No
 * field, API call, validation rule or button behavior changed — content and semantic tokens only.
 */
export function ProfilePage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [apiError, setApiError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const user = session.user;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    // `values` (not `defaultValues`) so the form re-syncs once the session's /me fetch
    // resolves — this page can mount before `session.user` is available.
    values: { name: user?.name ?? "", jobTitle: user?.jobTitle ?? "" },
  });

  if (!user) return null;

  async function onSubmit(values: Form) {
    setApiError(null);
    setSuccess(false);
    try {
      const { user: updated } = await apiRequest<{ user: SessionUser }>("/api/auth/profile", {
        method: "PATCH",
        body: values,
      });
      queryClient.setQueryData(SESSION_QUERY_KEY, updated);
      setSuccess(true);
    } catch (err) {
      setApiError(err instanceof ApiError ? err.message : "Could not update your profile.");
    }
  }

  const modulePermissions =
    user.role === "super_admin" ? ["All modules (Super Admin)"] : user.modules.map((module) => MODULE_LABELS[module]);

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeading title="My Profile" description="View and update your account information." />

      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-section-heading font-section text-foreground">{user.name}</p>
            <p className="truncate text-table font-table text-muted-foreground">{user.jobTitle || "No designation set"}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <StatusBadge tone="info">{ROLE_LABELS[user.role]}</StatusBadge>
              {/* Derived, not fetched: a disabled account cannot hold a session, so an
                  authenticated self-profile view is always for an active account. */}
              <StatusBadge tone="success">Active</StatusBadge>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <CardHeading>Personal information</CardHeading>
            <div className="space-y-1">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" aria-invalid={Boolean(errors.name)} {...register("name")} />
              {errors.name ? <p className="text-label font-label text-danger-foreground">{errors.name.message}</p> : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="jobTitle">Designation</Label>
              <Input id="jobTitle" {...register("jobTitle")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={user.email} disabled readOnly />
              <p className="text-supporting font-supporting text-muted-foreground">Email cannot be changed here.</p>
            </div>

            {apiError ? (
              <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-table font-table text-danger-foreground">
                {apiError}
              </p>
            ) : null}
            {success ? (
              <p role="status" className="rounded-md bg-success-surface px-3 py-2 text-table font-table text-success-foreground">
                Your profile has been updated.
              </p>
            ) : null}

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeading>Workspace access</CardHeading>
            <p className="mt-1 text-supporting font-supporting text-muted-foreground">Assigned entities</p>
            <ul className="mt-2 space-y-1.5">
              {session.entities.length > 0 ? (
                session.entities.map((entity) => (
                  <li key={entity.id} className="flex items-center gap-2 text-table font-table text-foreground">
                    <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{entity.name}</span>
                  </li>
                ))
              ) : (
                <li className="text-table font-table text-muted-foreground">None assigned</li>
              )}
            </ul>

            <p className="mt-4 text-supporting font-supporting text-muted-foreground">Module permissions</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {modulePermissions.length > 0 ? (
                modulePermissions.map((label) => (
                  <StatusBadge key={label} tone="info">
                    {label}
                  </StatusBadge>
                ))
              ) : (
                <span className="text-table font-table text-muted-foreground">None granted</span>
              )}
            </div>
          </Card>

          <Card>
            <CardHeading>Account security</CardHeading>
            <p className="mt-1 text-table font-table text-muted-foreground">Update the password used to sign in.</p>
            <Button
              type="button"
              variant="secondary"
              className="mt-3"
              onClick={() => navigate("/change-password", { state: { from: "/profile" } })}
            >
              Change password
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
