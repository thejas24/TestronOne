import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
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
    <div className="max-w-2xl space-y-6">
      <PageHeading title="My Profile" description="View and update your account information." />

      <Card>
        <div className="flex items-center gap-3 border-b border-neutral-200 pb-4">
          <Avatar name={user.name} size="md" />
          <div>
            <p className="text-sm font-semibold text-neutral-800">{user.name}</p>
            <p className="text-xs text-neutral-500">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <CardHeading>Personal information</CardHeading>
          <div className="space-y-1">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" aria-invalid={Boolean(errors.name)} {...register("name")} />
            {errors.name ? <p className="text-xs text-status-danger">{errors.name.message}</p> : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="jobTitle">Designation</Label>
            <Input id="jobTitle" {...register("jobTitle")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={user.email} disabled readOnly />
            <p className="text-xs text-neutral-500">Email cannot be changed here.</p>
          </div>

          {apiError ? (
            <p role="alert" className="rounded-md bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
              {apiError}
            </p>
          ) : null}
          {success ? (
            <p role="status" className="rounded-md bg-status-success/10 px-3 py-2 text-sm text-status-success">
              Your profile has been updated.
            </p>
          ) : null}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeading>Account information</CardHeading>
        <dl className="mt-3 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-neutral-500">Role</dt>
            <dd className="font-medium text-neutral-800">{ROLE_LABELS[user.role]}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-neutral-500">Account status</dt>
            <dd>
              {/* Derived, not fetched: a disabled account cannot hold a session, so an
                  authenticated self-profile view is always for an active account. */}
              <StatusBadge tone="success">Active</StatusBadge>
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-neutral-500">Assigned entities</dt>
            <dd className="text-right font-medium text-neutral-800">
              {session.entities.length > 0 ? session.entities.map((entity) => entity.name).join(", ") : "None"}
            </dd>
          </div>
          <div>
            <dt className="text-neutral-500">Module permissions</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {modulePermissions.length > 0 ? (
                modulePermissions.map((label) => (
                  <StatusBadge key={label} tone="info">
                    {label}
                  </StatusBadge>
                ))
              ) : (
                <span className="text-neutral-500">None granted</span>
              )}
            </dd>
          </div>
        </dl>
      </Card>

      <Card>
        <CardHeading>Account security</CardHeading>
        <p className="mt-1 text-sm text-neutral-600">Update the password used to sign in.</p>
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
  );
}
