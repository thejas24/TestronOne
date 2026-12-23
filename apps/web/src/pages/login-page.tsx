import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import { Link, Navigate, useLocation } from "react-router";
import { useSession } from "@/context/session-context";
import { ApiError } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandHeader } from "@/components/ui/brand-header";
import { AuthLayout } from "@/app/auth-layout";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const session = useSession();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  if (session.isAuthenticated) {
    const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";
    return <Navigate to={redirectTo} replace />;
  }

  async function onSubmit(values: LoginForm) {
    setApiError(null);
    try {
      await session.login(values.email, values.password);
    } catch (err) {
      // Matches the backend's intentionally generic message (apps/api/src/routes/auth.ts's
      // INVALID_LOGIN) — never surface a field-specific hint that would help enumerate accounts.
      setApiError(err instanceof ApiError ? err.message : "Could not sign in. Try again.");
    }
  }

  // FE-DS.2C owner correction: 2x the branding-panel logo size (h-14 -> h-28), login page only
  // — forgot-password and change-password keep AuthLayout's default size.
  return (
    <AuthLayout logoClassName="h-28">
      <div className="rounded-lg border border-border bg-card p-8">
        <BrandHeader />
        <h2 className="mt-5 text-section-heading font-section text-foreground">Welcome</h2>
        <p className="mt-1 text-table font-table text-muted-foreground">Sign in to continue to Testron ONE.</p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="username" aria-invalid={Boolean(errors.email)} {...register("email")} />
            {errors.email ? <p className="text-xs text-danger-foreground">{errors.email.message}</p> : null}
          </div>

          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                className="pr-9"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-neutral-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
            {errors.password ? <p className="text-xs text-danger-foreground">{errors.password.message}</p> : null}
          </div>

          {apiError ? (
            <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger-foreground">
              {apiError}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign In"}
          </Button>
        </form>

        <Link to="/forgot-password" className="mt-4 block text-center text-sm text-link-foreground hover:underline">
          Forgot your password?
        </Link>
      </div>
    </AuthLayout>
  );
}
