import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Building2, CheckCircle2, Info, KeyRound, LayoutGrid, Lock, Mail, Pencil, ShieldCheck, UserRound } from "lucide-react";
import { APP_MODULES, MODULE_LABELS, ROLE_LABELS } from "@testron/shared";
import { apiRequest } from "@/api/http";
import { ApiError } from "@/api/errors";
import { SESSION_QUERY_KEY, useSession } from "@/context/session-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { CardTitle } from "@/components/company/card-title";
import { Chip } from "@/components/page-chips";
import { PageHeading } from "@/components/ui/page-heading";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import { MODULE_ICONS, ROLE_ICONS } from "@/components/user-icons";
import type { SessionUser } from "@testron/shared";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255, "Use 255 characters or fewer"),
  jobTitle: z.string().trim().max(255, "Use 255 characters or fewer").optional(),
});
type Form = z.infer<typeof schema>;

/**
 * My Profile (SPEC-0001-ADD-001, CHG-000052): view first, like the Users panel. Only `name` and
 * `jobTitle` are editable — the only self-profile fields `apps/api/src/routes/auth.ts`'s
 * `profileSchema` accepts besides a password change. Email, role, account status, entities and
 * modules have no self-service write path, so they are shown as text, never as inert inputs.
 * There is no `phone` field on the `User` model — not shown, not invented.
 */
export function ProfilePage() {
  const session = useSession();
  const navigate = useNavigate();
  const user = session.user;
  if (!user) return null;

  const RoleIcon = ROLE_ICONS[user.role];
  const activeEntity = session.entities.find((entity) => entity.id === session.activeEntityId);

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeading title="My Profile" description="Your details, what you can access and your password." />

      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-section-heading font-section text-foreground">{user.name}</h2>
              {/* Derived, not fetched: a disabled account cannot hold a session. */}
              <StatusBadge tone="success">Active</StatusBadge>
            </div>
            <p className="truncate text-table font-table text-muted-foreground">{user.jobTitle || "No designation yet"}</p>
            <ul aria-label="Account summary" className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-table text-foreground">
              <Chip icon={Mail} label="Email">{user.email}</Chip>
              <Chip icon={RoleIcon} label="Role">{ROLE_LABELS[user.role]}</Chip>
              {activeEntity ? <Chip icon={Building2} label="Working in">{activeEntity.name}</Chip> : null}
            </ul>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PersonalCard user={user} />
        <div className="space-y-6">
          <AccessCard />
          <Card className="space-y-3">
            <CardTitle icon={KeyRound}>Password</CardTitle>
            <p className="text-table font-table text-muted-foreground">
              Change the password you sign in with. Saving a new one signs you out on your other devices.
            </p>
            <Button type="button" variant="secondary" onClick={() => navigate("/change-password", { state: { from: "/profile" } })}>
              <KeyRound aria-hidden />
              Change Password
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ReadRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-supporting font-supporting text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-table font-table text-foreground">{children}</dd>
    </div>
  );
}

function PersonalCard({ user }: { user: SessionUser }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    // `values` (not `defaultValues`) so the form re-syncs with the session after a save.
    values: { name: user.name, jobTitle: user.jobTitle ?? "" },
  });

  function startEdit() {
    reset();
    setApiError(null);
    setSaved(false);
    setEditing(true);
  }
  function cancel() {
    reset();
    setApiError(null);
    setEditing(false);
  }

  async function onSubmit(values: Form) {
    setApiError(null);
    try {
      const { user: updated } = await apiRequest<{ user: SessionUser }>("/api/auth/profile", { method: "PATCH", body: values });
      queryClient.setQueryData(SESSION_QUERY_KEY, updated);
      setSaved(true);
      setEditing(false);
    } catch (err) {
      if (err instanceof ApiError && (err.field === "name" || err.field === "jobTitle")) setError(err.field, { message: err.message });
      else setApiError(err instanceof ApiError ? err.message : "Could not update your profile.");
    }
  }

  return (
    <Card className="space-y-4">
      <CardTitle
        icon={UserRound}
        action={
          !editing ? (
            <Button size="sm" variant="ghost" aria-label="Edit personal information" onClick={startEdit}>
              <Pencil aria-hidden />
              Edit
            </Button>
          ) : null
        }
      >
        Personal Information
      </CardTitle>

      {saved && !editing ? (
        <p role="status" className="flex items-center gap-2 rounded-md bg-success-surface px-3 py-2 text-table font-table text-success-foreground">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Your profile has been updated.
        </p>
      ) : null}

      {editing ? (
        <form
          className="space-y-4"
          onSubmit={handleSubmit(onSubmit)}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancel();
          }}
          noValidate
          aria-label="Personal information"
        >
          <div className="space-y-1">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              autoFocus
              autoComplete="name"
              maxLength={255}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...register("name")}
            />
            {errors.name ? <p id="name-error" className="text-label font-label text-danger-foreground">{errors.name.message}</p> : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="jobTitle">Designation</Label>
            <Input
              id="jobTitle"
              autoComplete="organization-title"
              maxLength={255}
              placeholder="For example Sales Engineer"
              aria-invalid={Boolean(errors.jobTitle)}
              aria-describedby="jobTitle-hint"
              {...register("jobTitle")}
            />
            <p id="jobTitle-hint" className="text-supporting font-supporting text-muted-foreground">
              {errors.jobTitle ? <span className="text-danger-foreground">{errors.jobTitle.message}</span> : "Shown under your name across the app."}
            </p>
          </div>

          {apiError ? (
            <p role="alert" className="rounded-md bg-danger-surface px-3 py-2 text-table font-table text-danger-foreground">
              {apiError}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting ? "Saving…" : "Save Changes"}
            </Button>
            <Button type="button" variant="secondary" onClick={cancel} disabled={isSubmitting}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <dl className="space-y-3">
          <ReadRow label="Full Name">{user.name}</ReadRow>
          <ReadRow label="Designation">{user.jobTitle || <span className="text-muted-foreground">Not set</span>}</ReadRow>
          <ReadRow label="Email">{user.email}</ReadRow>
        </dl>
      )}

      <p className="flex items-start gap-2 text-supporting font-supporting text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Your email, role and access are managed by an Admin on the Users page.
      </p>
    </Card>
  );
}

function AccessCard() {
  const session = useSession();
  const user = session.user!;
  const isSuper = user.role === "super_admin";
  const modules = isSuper ? [...APP_MODULES] : APP_MODULES.filter((m) => user.modules.includes(m));

  return (
    <Card className="space-y-4">
      <CardTitle icon={ShieldCheck}>Workspace Access</CardTitle>

      <section aria-labelledby="access-entities" className="space-y-2">
        <h3 id="access-entities" className="flex items-center gap-1.5 text-supporting font-supporting text-muted-foreground">
          <Building2 className="size-3.5" aria-hidden />
          Entities
        </h3>
        {session.entities.length > 0 ? (
          <ul aria-label="Assigned entities" className="space-y-1.5">
            {session.entities.map((entity) => {
              const current = entity.id === session.activeEntityId;
              return (
                <li key={entity.id} className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-table font-table text-foreground">
                  <span className="rounded bg-muted px-1.5 py-0.5 text-label font-label text-muted-foreground">{entity.code.toUpperCase()}</span>
                  <span className="min-w-0 flex-1 truncate" title={entity.name}>{entity.name}</span>
                  {current ? <StatusBadge tone="info">Current</StatusBadge> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-table font-table text-muted-foreground">None assigned</p>
        )}
      </section>

      <section aria-labelledby="access-modules" className="space-y-2">
        <h3 id="access-modules" className="flex items-center gap-1.5 text-supporting font-supporting text-muted-foreground">
          <LayoutGrid className="size-3.5" aria-hidden />
          Modules
          <span className="ml-auto">{isSuper ? "All modules" : `${modules.length} of ${APP_MODULES.length}`}</span>
        </h3>
        {modules.length > 0 ? (
          <ul aria-label="Your modules" className="flex flex-wrap gap-1.5">
            {modules.map((m) => {
              const Icon = MODULE_ICONS[m];
              return (
                <li key={m} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-label font-label text-foreground">
                  <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                  {MODULE_LABELS[m]}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-table font-table text-muted-foreground">None granted</p>
        )}
        {isSuper ? (
          <p className="flex items-start gap-1.5 text-supporting font-supporting text-muted-foreground">
            <BriefcaseBusiness className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            As a Super Admin you have every module.
          </p>
        ) : (
          <p className="flex items-start gap-1.5 text-supporting font-supporting text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Need more access? Ask an Admin.
          </p>
        )}
      </section>
    </Card>
  );
}
