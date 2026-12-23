import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router";
import { apiRequest } from "@/api/http";
import { ApiError } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandHeader } from "@/components/ui/brand-header";
import { AuthLayout } from "@/app/auth-layout";

const schema = z.object({ email: z.string().trim().min(1, "Email is required").email("Enter a valid email address") });
type Form = z.infer<typeof schema>;

/**
 * Mirrors apps/api/src/routes/auth.ts's POST /forgot-password exactly (always a generic
 * FORGOT_OK message, regardless of whether the email exists — never surface anything that
 * would let a caller enumerate accounts). Outbound email is disabled in local development
 * (apps/api/.env), so this confirms the request reached the backend, not that a message was
 * actually delivered — never claimed here.
 */
export function ForgotPasswordPage() {
  const [result, setResult] = useState<{ ok: true; message: string } | { error: string } | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Form) {
    setResult(null);
    try {
      const response = await apiRequest<{ ok: true; message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: values,
      });
      setResult(response);
    } catch (err) {
      setResult({ error: err instanceof ApiError ? err.message : "Could not submit the request." });
    }
  }

  return (
    <AuthLayout>
      <div className="rounded-lg border border-border bg-card p-8">
        <BrandHeader />
        <h2 className="mt-5 text-section-heading font-section text-foreground">Reset Your Password</h2>
        <p className="mt-1 text-table font-table text-muted-foreground">
          Enter your email and we&apos;ll send you reset instructions.
        </p>

        {result && "ok" in result ? (
          <p role="status" className="mt-4 rounded-md bg-info-surface px-3 py-2 text-sm text-info-foreground">
            {result.message}
          </p>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" {...register("email")} />
              {errors.email ? <p className="text-xs text-danger-foreground">{errors.email.message}</p> : null}
            </div>
            {result && "error" in result ? (
              <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-sm text-danger-foreground">
                {result.error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Submitting…" : "Send Reset Instructions"}
            </Button>
          </form>
        )}

        <Link to="/login" className="mt-4 block text-center text-sm text-link-foreground hover:underline">
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
