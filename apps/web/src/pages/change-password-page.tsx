import { useState, type KeyboardEvent, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Check, Circle, Eye, EyeOff, KeyRound, LogOut, ShieldAlert, TriangleAlert, UserRound } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/http";
import { ApiError } from "@/api/errors";
import { SESSION_QUERY_KEY, useSession } from "@/context/session-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandHeader } from "@/components/ui/brand-header";
import { AnimatedCheckmark } from "@/components/illustrations/animated-checkmark";
import { AuthLayout } from "@/app/auth-layout";
import { cn } from "@/lib/cn";
import type { SessionUser } from "@testron/shared";

const NO_EDGE_SPACES = /^\S(.*\S)?$/s;

/**
 * Same rules as `PATCH /api/auth/profile` (SPEC-0001-RULE-012): at least 8 characters, at most
 * 255, matching confirmation. CHG-000052 adds one page-side rule: no space at the start or end.
 * The server trims the new password before saving but sign-in does not trim, so such a password
 * could never be used to sign in (and one made only of spaces was silently not changed at all).
 */
const schema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(255, "Use 255 characters or fewer")
      .regex(NO_EDGE_SPACES, "Remove the space at the start or end"),
    newPasswordConfirm: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.newPasswordConfirm, {
    message: "Passwords do not match",
    path: ["newPasswordConfirm"],
  });

type Form = z.infer<typeof schema>;

/** Advisory only (never blocks saving): a rough guide from length and character variety. */
export function passwordStrength(value: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!value) return { score: 0, label: "" };
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  let score = 0;
  if (value.length >= 8) score++;
  if (value.length >= 12) score++;
  if (value.length >= 16 || (value.length >= 10 && variety >= 3)) score++;
  if (value.length >= 12 && variety >= 3) score++;
  const s = Math.min(Math.max(score, 1), 4) as 1 | 2 | 3 | 4;
  return { score: s, label: ["", "Weak", "Fair", "Good", "Strong"][s]! };
}

const BAR_TONES = ["", "bg-danger-foreground", "bg-warning-foreground", "bg-info-foreground", "bg-success-foreground"];

function PasswordField({
  id,
  label,
  autoComplete,
  error,
  register,
  describedBy,
  autoFocus,
  children,
}: {
  id: keyof Form;
  label: string;
  autoComplete: string;
  error?: string;
  register: ReturnType<typeof useForm<Form>>["register"];
  describedBy?: string;
  autoFocus?: boolean;
  children?: ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState?.("CapsLock") ?? false);
  const ids = [error ? `${id}-error` : null, capsLock ? `${id}-caps` : null, describedBy].filter(Boolean).join(" ") || undefined;
  const field = register(id);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={ids}
          className="pr-10"
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          {...field}
          onBlur={(e) => {
            setCapsLock(false);
            void field.onBlur(e);
          }}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {capsLock ? (
        <p id={`${id}-caps`} className="flex items-center gap-1.5 text-label font-label text-warning-foreground">
          <TriangleAlert className="size-3.5" aria-hidden />
          Caps Lock is on
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-label font-label text-danger-foreground">
          {error}
        </p>
      ) : null}
      {children}
    </div>
  );
}

function Requirement({ met, children }: { met: boolean; children: ReactNode }) {
  return (
    <li className={cn("flex items-center gap-1.5", met ? "text-success-foreground" : "text-muted-foreground")}>
      {met ? <Check className="size-3.5" aria-hidden /> : <Circle className="size-3.5" aria-hidden />}
      {children}
      <span className="sr-only">{met ? " (done)" : " (not yet)"}</span>
    </li>
  );
}

/**
 * Reuses the one existing password-change endpoint (PATCH /api/auth/profile,
 * apps/api/src/routes/auth.ts) for both the forced and the voluntary flow. The current name is
 * resent unchanged (`name` is always written by that route); this screen only changes the
 * password. CHG-000052: who is signed in, a Sign Out way out of the forced flow, live
 * requirements, an advisory strength guide, Caps Lock warning, server field errors shown on the
 * field, and a clear success state (the route signs out the user's other sessions).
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
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) });
  const [newPassword = "", confirm = ""] = useWatch({ control, name: ["newPassword", "newPasswordConfirm"] });

  const forced = Boolean(session.user?.mustChangePassword);
  const returnTo = (location.state as { from?: string } | null)?.from ?? "/";
  const strength = passwordStrength(newPassword);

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
      const field = err instanceof ApiError ? err.field : undefined;
      if (err instanceof ApiError && (field === "currentPassword" || field === "newPassword" || field === "newPasswordConfirm")) {
        setError(field, { message: err.message }, { shouldFocus: true });
      } else {
        setApiError(err instanceof ApiError ? err.message : "Could not update your password.");
      }
    }
  }

  return (
    <AuthLayout>
      <div className="rounded-lg border border-border bg-card p-6 sm:p-8">
        <BrandHeader />

        {success ? (
          <div className="mt-6 flex flex-col items-center text-center" role="status">
            <AnimatedCheckmark className="size-14 text-success-foreground" />
            <h2 className="mt-4 text-section-heading font-section text-foreground">Your password has been updated.</h2>
            <p className="mt-1 text-table font-table text-muted-foreground">
              Use it the next time you sign in. You are still signed in here; your other devices have been signed out.
            </p>
            <Button className="mt-6 w-full" onClick={() => navigate(returnTo)} autoFocus>
              Continue
            </Button>
          </div>
        ) : (
          <>
            {!forced ? (
              <button
                type="button"
                onClick={() => navigate(returnTo)}
                className="mt-5 inline-flex items-center gap-1 text-table font-table text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </button>
            ) : null}
            <div className="mt-4 flex items-start gap-3">
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", forced ? "bg-warning-surface text-warning-foreground" : "bg-primary/10 text-brand-foreground")}>
                {forced ? <ShieldAlert className="size-5" aria-hidden /> : <KeyRound className="size-5" aria-hidden />}
              </span>
              <div className="min-w-0">
                <h2 className="text-section-heading font-section text-foreground">{forced ? "Choose a New Password" : "Change Your Password"}</h2>
                <p className="text-table font-table text-muted-foreground">
                  {forced
                    ? "You must set a new password before continuing. Use the temporary password you were given as the current password."
                    : "Saving a new password signs you out on your other devices."}
                </p>
              </div>
            </div>

            {session.user ? (
              <p className="mt-4 flex min-w-0 items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-table font-table text-muted-foreground">
                <UserRound className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  Signed in as <span className="font-medium text-foreground">{session.user.email}</span>
                </span>
              </p>
            ) : null}

            <form className="mt-5 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate aria-label={forced ? "Choose a new password" : "Change your password"}>
              {/* Lets password managers tie the new password to this account. */}
              <input type="text" name="username" autoComplete="username" value={session.user?.email ?? ""} readOnly hidden />
              <PasswordField
                id="currentPassword"
                label="Current Password"
                autoComplete="current-password"
                autoFocus
                error={errors.currentPassword?.message}
                register={register}
              />
              <PasswordField
                id="newPassword"
                label="New Password"
                autoComplete="new-password"
                error={errors.newPassword?.message}
                register={register}
                describedBy="newPassword-rules"
              >
                <div id="newPassword-rules" className="space-y-1.5 pt-0.5">
                  <div className="flex items-center gap-2">
                    <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
                      {[1, 2, 3, 4].map((n) => (
                        <span key={n} className={cn("h-1 rounded-full", strength.score >= n ? BAR_TONES[strength.score] : "bg-muted")} />
                      ))}
                    </div>
                    <span className="w-14 text-right text-label font-label text-muted-foreground" aria-live="polite">
                      {strength.label ? <><span className="sr-only">Strength: </span>{strength.label}</> : null}
                    </span>
                  </div>
                  <ul className="space-y-0.5 text-label font-label">
                    <Requirement met={newPassword.length >= 8}>At least 8 characters</Requirement>
                    <Requirement met={newPassword.length > 0 && NO_EDGE_SPACES.test(newPassword)}>No space at the start or end</Requirement>
                  </ul>
                  <p className="text-supporting font-supporting text-muted-foreground">Longer is stronger: a short phrase of a few words works well.</p>
                </div>
              </PasswordField>
              <PasswordField
                id="newPasswordConfirm"
                label="Confirm New Password"
                autoComplete="new-password"
                error={errors.newPasswordConfirm?.message}
                register={register}
                describedBy={confirm && !errors.newPasswordConfirm ? "newPasswordConfirm-match" : undefined}
              >
                {confirm && !errors.newPasswordConfirm ? (
                  <p
                    id="newPasswordConfirm-match"
                    className={cn("flex items-center gap-1.5 text-label font-label", confirm === newPassword ? "text-success-foreground" : "text-muted-foreground")}
                  >
                    {confirm === newPassword ? <Check className="size-3.5" aria-hidden /> : <Circle className="size-3.5" aria-hidden />}
                    {confirm === newPassword ? "Passwords match" : "Not matching yet"}
                  </p>
                ) : null}
              </PasswordField>

              {apiError ? (
                <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-table font-table text-danger-foreground">
                  {apiError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                {!forced ? (
                  <Button type="button" variant="secondary" className="sm:flex-1" onClick={() => navigate(returnTo)} disabled={isSubmitting}>
                    Cancel
                  </Button>
                ) : null}
                <Button type="submit" className="sm:flex-1" disabled={isSubmitting}>
                  {isSubmitting ? "Saving…" : "Save Password"}
                </Button>
              </div>
            </form>

            {forced ? (
              <div className="mt-5 border-t border-border pt-4 text-center">
                <Button type="button" variant="ghost" size="sm" onClick={() => void session.logout()}>
                  <LogOut aria-hidden />
                  Not you? Sign Out
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </AuthLayout>
  );
}
