import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/http";
import { ApiError } from "@/api/errors";
import { SESSION_QUERY_KEY, useSession } from "@/context/session-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandHeader } from "@/components/ui/brand-header";
import { AuthLayout } from "@/app/auth-layout";
import type { SessionUser } from "@testron/shared";

const schema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    newPasswordConfirm: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirm, {
    message: "Passwords do not match",
    path: ["newPasswordConfirm"],
  });

type Form = z.infer<typeof schema>;

function PasswordField({
  id,
  label,
  autoComplete,
  error,
  register,
}: {
  id: keyof Form;
  label: string;
  autoComplete: string;
  error?: string;
  register: ReturnType<typeof useForm<Form>>["register"];
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          className="pr-9"
          {...register(id)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-neutral-600"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {error ? <p className="text-xs text-danger-foreground">{error}</p> : null}
    </div>
  );
}

/**
 * Reuses the one existing password-change endpoint (PATCH /api/auth/profile,
 * apps/api/src/routes/auth.ts) for both flows it already supports — it only requires
 * `requireAuth`, not `requireFreshPassword`, and only forces `newPassword` to be present when
 * `mustChangePassword` is true (see the route's own `if (existing.mustChangePassword &&
 * !newPassword)` check). No backend change was needed to add a voluntary entry point; the gap
 * was purely a missing frontend link (correction 01, 2026-12-10).
 *
 * `name`/`jobTitle` are intentionally left out of this form's body: the backend only applies a
 * field when it's present and truthy (`jobTitle: parsed.data.jobTitle?.trim() ?? existing.jobTitle`
 * for jobTitle; `name` itself is always written from the request, so the current name is
 * resent unchanged via `session.user.name` rather than exposed as an editable field here —
 * this screen's job is a password change, not a profile edit).
 */
export function ChangePasswordPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [apiError, setApiError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) });

  const forced = Boolean(session.user?.mustChangePassword);
  const returnTo = (location.state as { from?: string } | null)?.from ?? "/";

  async function onSubmit(values: Form) {
    setApiError(null);
    try {
      const { user } = await apiRequest<{ user: SessionUser }>("/api/auth/profile", {
        method: "PATCH",
        body: { name: session.user?.name ?? "", ...values },
      });
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      if (forced) {
        navigate("/", { replace: true });
      } else {
        setSuccess(true);
      }
    } catch (err) {
      setApiError(err instanceof ApiError ? err.message : "Could not update your password.");
    }
  }

  return (
    <AuthLayout>
      <div className="rounded-lg border border-border bg-card p-8">
        <BrandHeader />
        <h2 className="mt-5 text-section-heading font-section text-foreground">
          {forced ? "Choose a New Password" : "Change Your Password"}
        </h2>
        {forced ? (
          <p className="mt-1 text-table font-table text-muted-foreground">You must set a new password before continuing.</p>
        ) : null}

        {success ? (
          <div className="mt-4 space-y-4">
            <p role="status" className="rounded-md bg-success-surface px-3 py-2 text-sm text-success-foreground">
              Your password has been updated.
            </p>
            <Button className="w-full" onClick={() => navigate(returnTo)}>
              Continue
            </Button>
          </div>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <PasswordField id="currentPassword" label="Current Password" autoComplete="current-password" error={errors.currentPassword?.message} register={register} />
            <PasswordField id="newPassword" label="New Password" autoComplete="new-password" error={errors.newPassword?.message} register={register} />
            <PasswordField id="newPasswordConfirm" label="Confirm New Password" autoComplete="new-password" error={errors.newPasswordConfirm?.message} register={register} />

            {apiError ? (
              <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger-foreground">
                {apiError}
              </p>
            ) : null}

            <div className="flex gap-2">
              {!forced ? (
                <Button type="button" variant="secondary" className="flex-1" onClick={() => navigate(returnTo)}>
                  Cancel
                </Button>
              ) : null}
              <Button type="submit" className="flex-1" disabled={isSubmitting}>
                {isSubmitting ? "Saving…" : "Save Password"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
