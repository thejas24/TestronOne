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
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 p-4">
      <div className="w-full max-w-sm rounded-lg border border-neutral-200 bg-neutral-0 p-6">
        <BrandHeader />
        <h1 className="mt-4 text-base font-semibold text-neutral-800">Reset your password</h1>

        {result && "ok" in result ? (
          <p role="status" className="mt-4 rounded-md bg-status-info/10 px-3 py-2 text-sm text-status-info">
            {result.message}
          </p>
        ) : (
          <form className="mt-4 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" {...register("email")} />
              {errors.email ? <p className="text-xs text-status-danger">{errors.email.message}</p> : null}
            </div>
            {result && "error" in result ? (
              <p role="alert" className="rounded-md bg-status-danger/10 px-3 py-2 text-sm text-status-danger">
                {result.error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Submitting…" : "Send reset instructions"}
            </Button>
          </form>
        )}

        <Link to="/login" className="mt-4 block text-center text-sm text-testron-blue-600 hover:underline">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
