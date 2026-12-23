import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, Search, UserCog } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { APP_MODULES, MODULE_LABELS, type AppModule, type Role } from "@testron/shared";
import { ApiError } from "@/api/errors";
import {
  ADMIN_NEVER_GRANTS, REASON_MODULES, ROLE_LABELS, assignableRoles, createUser, deleteUser, fetchAudit, fetchOpenLeadCount, fetchPermissionUsers,
  fetchUsers, savePermissions, setUserActive, updateUser, type PermissionRow, type UserRow,
} from "@/api/users";
import { Field, selectClass } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Card, CardHeading } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

const message = (e: unknown, fallback: string) => (e instanceof ApiError || e instanceof Error ? e.message : fallback);
const invalidateUsers = (qc: ReturnType<typeof useQueryClient>) => {
  void qc.invalidateQueries({ queryKey: ["users"] });
  void qc.invalidateQueries({ queryKey: ["permission-users"] });
  void qc.invalidateQueries({ queryKey: ["permission-audit"] });
};

/** SPEC-0002-SCR-002 (ADD-003): users, access and permission history on one screen. */
export function UsersPage() {
  const { user: actor } = useSession();
  const isSuper = actor?.role === "super_admin";
  const [tab, setTab] = useState<"users" | "history">("users");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [state, setState] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const narrow = useNarrowScreen();
  const panelRef = useRef<HTMLDivElement>(null);
  // On a phone the user panel sits under the list, so bring it into view after choosing a user.
  const selectUser = (id: number) => {
    setSelectedId(id);
    if (narrow) requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const [creating, setCreating] = useState(false);
  const [shownPassword, setShownPassword] = useState<{ name: string; password: string } | null>(null);

  const users = useQuery({ queryKey: ["users"], queryFn: ({ signal }) => fetchUsers(signal) });
  const permissions = useQuery({ queryKey: ["permission-users"], queryFn: ({ signal }) => fetchPermissionUsers(signal) });
  const permById = useMemo(() => new Map((permissions.data?.users ?? []).map((p) => [p.id, p])), [permissions.data]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (users.data?.users ?? []).filter((u) =>
      (!term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)) &&
      (!role || u.role === role) && (!state || (state === "active") === u.active));
  }, [users.data, search, role, state]);
  const selected = users.data?.users.find((u) => u.id === selectedId) ?? null;
  if (!actor) return null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="Users" description="Create staff accounts, set their access and review permission changes." />
      <div className="flex flex-wrap items-end gap-3">
        <div role="tablist" aria-label="Users sections" className="flex flex-wrap gap-1">
          <Button role="tab" aria-selected={tab === "users"} variant={tab === "users" ? "primary" : "secondary"} size="sm" onClick={() => setTab("users")}>Users</Button>
          {isSuper ? <Button role="tab" aria-selected={tab === "history"} variant={tab === "history" ? "primary" : "secondary"} size="sm" onClick={() => setTab("history")}>Permission History</Button> : null}
        </div>
        {tab === "users" ? (
          <>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input aria-label="Search users" placeholder="Name or email" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select aria-label="Filter by role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">All Roles</option>
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
            <select aria-label="Filter by status" className={selectClass} value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Active and Inactive</option><option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
            <Button className="sm:ml-auto" onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" />New User</Button>
          </>
        ) : null}
      </div>

      {tab === "history" && isSuper ? <HistoryTable names={new Map((users.data?.users ?? []).map((u) => [u.id, u.name]))} /> : null}

      {tab === "users" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_26rem]">
          <div>
            {users.isLoading ? <LoadingState label="Loading users…" /> : null}
            {users.isError ? <p role="alert" className="text-danger-foreground">Could not load users. {message(users.error, "")}</p> : null}
            {users.data && rows.length === 0 ? <EmptyState icon={UserCog} title="No users found" description="Change the search or filters." /> : null}
            {rows.length > 0 && narrow ? (
              <RecordCardList label="Users">
                {rows.map((u) => {
                  const p = permById.get(u.id);
                  return (
                    <RecordCard
                      key={u.id}
                      className={u.id === selectedId ? "border-primary" : undefined}
                      title={<button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => selectUser(u.id)}>{u.name}</button>}
                      badge={<StatusBadge tone={u.active ? "success" : "neutral"}>{u.active ? "Active" : "Inactive"}</StatusBadge>}
                      fields={[["Email", u.email], ["Role", ROLE_LABELS[u.role]], ["Entities", p ? p.entities.map((e) => e.code.toUpperCase()).join(", ") || "—" : u.role === "super_admin" ? "All" : "—"], ["Modules", p ? String(p.modules.length) : "—"]]}
                    />
                  );
                })}
              </RecordCardList>
            ) : null}
            {rows.length > 0 && !narrow ? (
              <table className="w-full text-left text-table">
                <thead className="border-b border-border text-label text-muted-foreground">
                  <tr><th className="py-2 pr-3">Name</th><th className="pr-3">Role</th><th className="pr-3">Entities</th><th className="pr-3">Modules</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {rows.map((u) => {
                    const p = permById.get(u.id);
                    return (
                      <tr key={u.id} className={`border-b border-border/60 ${u.id === selectedId ? "bg-accent/40" : ""}`}>
                        <td className="py-2 pr-3">
                          <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setSelectedId(u.id)}>{u.name}</button>
                          <span className="block text-label text-muted-foreground">{u.email}</span>
                        </td>
                        <td className="pr-3">{ROLE_LABELS[u.role]}</td>
                        <td className="pr-3">{p ? p.entities.map((e) => e.code.toUpperCase()).join(", ") || "—" : u.role === "super_admin" ? "All" : "—"}</td>
                        <td className="pr-3">{p ? p.modules.length : "—"}</td>
                        <td><StatusBadge tone={u.active ? "success" : "neutral"}>{u.active ? "Active" : "Inactive"}</StatusBadge></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : null}
          </div>
          <div ref={panelRef} className="scroll-mt-16">
            {selected ? (
              <UserPanel key={selected.id} user={selected} perm={permById.get(selected.id)} allUsers={users.data?.users ?? []} entities={permissions.data?.entities ?? []} onPassword={setShownPassword} />
            ) : <Card><p className="text-table text-muted-foreground">Select a user to edit details and access.</p></Card>}
          </div>
        </div>
      ) : null}

      {creating ? <CreateUserDialog onClose={() => setCreating(false)} onCreated={(name, password) => { setCreating(false); setShownPassword({ name, password }); }} /> : null}
      {shownPassword ? <PasswordDialog name={shownPassword.name} password={shownPassword.password} onClose={() => setShownPassword(null)} /> : null}
    </div>
  );
}

function CreateUserDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (name: string, password: string) => void }) {
  const { user: actor } = useSession();
  const qc = useQueryClient();
  const options = assignableRoles(actor!.role);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("sales");
  const [error, setError] = useState("");
  const create = useMutation({
    mutationFn: () => createUser({ name: name.trim(), email: email.trim(), role }),
    onSuccess: (res) => { invalidateUsers(qc); onCreated(res.user.name, res.temporaryPassword); },
    onError: (e) => setError(message(e, "Could not create the user")),
  });
  return (
    <Dialog open onClose={onClose} title="New User" description="A temporary password is generated and shown once. The user must change it at first sign-in.">
      <form className="flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); create.mutate(); }}>
        <Field label="Name" htmlFor="nu-name"><Input id="nu-name" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Email" htmlFor="nu-email"><Input id="nu-email" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Role" htmlFor="nu-role">
          <select id="nu-role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {options.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </Field>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={create.isPending || !name.trim() || !email.trim()}>{create.isPending ? "Creating…" : "Create User"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ name, password, onClose }: { name: string; password: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog open onClose={onClose} title="Temporary Password" description={`Give this to ${name}. It is shown only once and cannot be retrieved later.`}>
      <div className="flex flex-col gap-3">
        <p data-testid="temporary-password" className="select-all rounded-md border border-border bg-muted p-3 font-mono text-base tracking-wide">{password}</p>
        <p className="text-table text-muted-foreground">{name} must choose a new password when signing in.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(password).then(() => setCopied(true)); }}><Copy className="h-4 w-4" aria-hidden="true" />{copied ? "Copied" : "Copy"}</Button>
          <Button type="button" onClick={onClose}>I Have Saved It</Button>
        </div>
      </div>
    </Dialog>
  );
}

function UserPanel({ user, perm, allUsers, entities, onPassword }: {
  user: UserRow; perm: PermissionRow | undefined; allUsers: UserRow[]; entities: { id: number; code: string; name: string }[];
  onPassword: (v: { name: string; password: string }) => void;
}) {
  const { user: actor } = useSession();
  const qc = useQueryClient();
  const isSuper = actor!.role === "super_admin";
  const isSelf = user.id === actor!.id;
  // Backend is authoritative; this only decides which controls to show (SPEC-0002 RULE-004, ADD-003 G1).
  const canManage = isSuper || (!isSelf && (user.role === "sales" || user.role === "billing"));
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<Role>(user.role);
  const [error, setError] = useState("");
  const [deactivating, setDeactivating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const roles =assignableRoles(actor!.role);
  const save = useMutation({
    mutationFn: () => updateUser(user.id, { name: name.trim(), email: email.trim(), role, active: user.active }),
    onSuccess: () => { notify.success("User saved"); invalidateUsers(qc); },
    onError: (e) => setError(message(e, "Could not save")),
  });
  const reset = useMutation({
    mutationFn: () => updateUser(user.id, { name: user.name, email: user.email, role: user.role, active: user.active, resetPassword: true }),
    onSuccess: (res) => { invalidateUsers(qc); if (res.temporaryPassword) onPassword({ name: user.name, password: res.temporaryPassword }); },
    onError: (e) => setError(message(e, "Could not reset the password")),
  });
  const activate = useMutation({
    mutationFn: () => setUserActive(user.id, {}),
    onSuccess: () => { notify.success("User activated"); invalidateUsers(qc); },
    onError: (e) => setError(message(e, "Could not activate")),
  });
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeading>{user.name}</CardHeading>
        <form className="mt-3 flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); save.mutate(); }}>
          <Field label="Name" htmlFor="u-name"><Input id="u-name" required maxLength={255} disabled={!canManage && !isSelf} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email" htmlFor="u-email"><Input id="u-email" type="email" required maxLength={255} disabled={!canManage && !isSelf} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Role" htmlFor="u-role">
            <select id="u-role" className={selectClass} disabled={!canManage || isSelf} value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {(roles.includes(user.role) ? roles : [user.role, ...roles]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </Field>
          {!canManage ? <p className="text-label text-muted-foreground">{isSelf ? "Use My Profile to change your own details." : "Only a Super Admin can manage Admin and Super Admin accounts."}</p> : null}
          {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
              <Button type="button" variant="secondary" disabled={reset.isPending} onClick={() => { setError(""); reset.mutate(); }}>Reset Password</Button>
              {!isSelf ? (user.active
                ? <Button type="button" variant="destructive" onClick={() => setDeactivating(true)}>Deactivate</Button>
                : <Button type="button" variant="secondary" disabled={activate.isPending} onClick={() => { setError(""); activate.mutate(); }}>Activate</Button>) : null}
              {isSuper && !isSelf && !user.active
                ? <Button type="button" variant="destructive" onClick={() => setDeleting(true)}>Delete User</Button> : null}
            </div>
          ) : null}
        </form>
      </Card>
      <AccessCard user={user} perm={perm} canManage={canManage && !isSelf} entities={entities} />
      {deactivating ? <DeactivateDialog user={user} others={allUsers.filter((u) => u.active && u.id !== user.id)} onClose={() => setDeactivating(false)} /> : null}
      {deleting ? <DeleteDialog user={user} onClose={() => setDeleting(false)} /> : null}
    </div>
  );
}

function AccessCard({ user, perm, canManage, entities }: { user: UserRow; perm: PermissionRow | undefined; canManage: boolean; entities: { id: number; code: string; name: string }[] }) {
  const { user: actor } = useSession();
  const qc = useQueryClient();
  const isSuper = actor!.role === "super_admin";
  const [entityIds, setEntityIds] = useState<number[]>(perm?.entityIds ?? []);
  const [modules, setModules] = useState<AppModule[]>(perm?.modules ?? []);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setEntityIds(perm?.entityIds ?? []); setModules(perm?.modules ?? []); }, [perm]);
  // Admin may tick only modules the Admin holds, and never users, masters or quotation_sheets.
  const grantable = (m: AppModule) => isSuper || (actor!.modules.includes(m) && !ADMIN_NEVER_GRANTS.includes(m));
  const changedModules = APP_MODULES.filter((m) => modules.includes(m) !== (perm?.modules ?? []).includes(m));
  const entitiesChanged = JSON.stringify([...entityIds].sort()) !== JSON.stringify([...(perm?.entityIds ?? [])].sort());
  const needsReason = entitiesChanged || changedModules.some((m) => REASON_MODULES.includes(m));
  const dirty = entitiesChanged || changedModules.length > 0;
  const save = useMutation({
    mutationFn: () => savePermissions(user.id, { entityIds, modules, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    onSuccess: () => { notify.success("Access saved"); setReason(""); invalidateUsers(qc); },
    onError: (e) => setError(message(e, "Could not save access")),
  });
  const superTarget = user.role === "super_admin";
  return (
    <Card>
      <CardHeading>Access</CardHeading>
      {!perm ? <p className="mt-2 text-table text-muted-foreground">{superTarget ? "A Super Admin has every entity and module." : "Access for this account is managed by a Super Admin."}</p> : (
        <form className="mt-3 flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); save.mutate(); }}>
          {isSuper ? (
            <fieldset className="flex flex-col gap-1"><legend className="text-label text-muted-foreground">Entities</legend>
              {entities.map((e) => (
                <label key={e.id} className="flex items-center gap-2 text-table">
                  <input type="checkbox" disabled={!canManage || superTarget} checked={entityIds.includes(e.id)} onChange={(ev) => setEntityIds(ev.target.checked ? [...entityIds, e.id] : entityIds.filter((x) => x !== e.id))} />{e.name} ({e.code.toUpperCase()})
                </label>
              ))}
            </fieldset>
          ) : <p className="text-table">Entities: {perm.entities.map((e) => e.code.toUpperCase()).join(", ") || "—"}</p>}
          <fieldset className="flex flex-col gap-1"><legend className="text-label text-muted-foreground">Modules</legend>
            {APP_MODULES.map((m) => (
              <label key={m} className="flex items-center gap-2 text-table">
                <input type="checkbox" disabled={!canManage || superTarget || !grantable(m)} checked={modules.includes(m)} onChange={(ev) => setModules(ev.target.checked ? [...modules, m] : modules.filter((x) => x !== m))} />{MODULE_LABELS[m]}
              </label>
            ))}
          </fieldset>
          {canManage && dirty && needsReason ? (
            <Field label="Reason (required for this change)" htmlFor="a-reason"><Input id="a-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          ) : null}
          {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
          {canManage && !superTarget ? <div><Button type="submit" disabled={!dirty || save.isPending || (needsReason && !reason.trim())}>{save.isPending ? "Saving…" : "Save Access"}</Button></div> : null}
        </form>
      )}
    </Card>
  );
}

function DeactivateDialog({ user, others, onClose }: { user: UserRow; others: UserRow[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [reassign, setReassign] = useState("");
  const [error, setError] = useState("");
  const count = useQuery({ queryKey: ["user-open-leads", user.id], queryFn: ({ signal }) => fetchOpenLeadCount(user.id, signal) });
  const open = count.data?.count ?? 0;
  const deactivate = useMutation({
    mutationFn: () => setUserActive(user.id, open > 0 ? { reassignLeadsTo: Number(reassign) } : {}),
    onSuccess: () => { notify.success("User deactivated"); invalidateUsers(qc); onClose(); },
    onError: (e) => setError(message(e, "Could not deactivate")),
  });
  return (
    <Dialog open onClose={onClose} title={`Deactivate ${user.name}`} description="The user is signed out and cannot sign in. Their history is kept.">
      <form className="flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); deactivate.mutate(); }}>
        {count.isLoading ? <LoadingState label="Checking open leads…" /> : null}
        {open > 0 ? (
          <Field label={`This user owns ${open} open lead(s). Reassign them to`} htmlFor="d-to">
            <select id="d-to" className={selectClass} value={reassign} onChange={(e) => setReassign(e.target.value)}>
              <option value="">Choose a colleague…</option>
              {others.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </Field>
        ) : null}
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="destructive" disabled={deactivate.isPending || count.isLoading || (open > 0 && !reassign)}>{deactivate.isPending ? "Deactivating…" : "Deactivate"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

/** SPEC-0002-ADD-004: permanent; the account row is kept for history but hidden. */
function DeleteDialog({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const remove = useMutation({
    mutationFn: () => deleteUser(user.id),
    onSuccess: (res) => {
      const moved = [
        res.leadsMoved ? `${res.leadsMoved} lead(s)` : "",
        res.companiesMoved ? `${res.companiesMoved} company(ies)` : "",
        res.enquiriesMoved ? `${res.enquiriesMoved} enquiry(ies)` : "",
      ].filter(Boolean);
      notify.success("User deleted", moved.length ? `${moved.join(", ")} moved to you.` : undefined);
      invalidateUsers(qc);
      onClose();
    },
    onError: (e) => setError(message(e, "Could not delete")),
  });
  return (
    <Dialog open onClose={onClose} title={`Delete ${user.name}`} description="This cannot be undone. The user disappears from this list and can never sign in or be activated again.">
      <div className="flex flex-col gap-3">
        <ul className="list-disc pl-5 text-table text-muted-foreground">
          <li>Every lead and company {user.name} owns, and every enquiry assigned to them, moves to you. You can reassign them later.</li>
          <li>Past activity, notes and history keep {user.name}'s name.</li>
          <li>The email address {user.email} can be used for a new account.</li>
        </ul>
        {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => { setError(""); remove.mutate(); }}>{remove.isPending ? "Deleting…" : "Delete User"}</Button>
        </div>
      </div>
    </Dialog>
  );
}

function HistoryTable({ names }: { names: Map<number, string> }) {
  const audit = useQuery({ queryKey: ["permission-audit"], queryFn: ({ signal }) => fetchAudit(undefined, signal) });
  const show = (v: unknown) => (v === null || v === undefined ? "—" : typeof v === "string" ? v : JSON.stringify(v));
  if (audit.isLoading) return <LoadingState label="Loading history…" />;
  if (audit.isError) return <p role="alert" className="text-danger-foreground">Could not load history. {message(audit.error, "")}</p>;
  const entries = audit.data?.entries ?? [];
  if (entries.length === 0) return <EmptyState icon={UserCog} title="No permission changes yet" description="Every grant and revoke is recorded here." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-table">
        <thead className="border-b border-border text-label text-muted-foreground">
          <tr><th className="py-2 pr-3">When</th><th className="pr-3">By</th><th className="pr-3">User</th><th className="pr-3">Change</th><th className="pr-3">Before → after</th><th>Reason</th></tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id} className="border-b border-border/60 align-top">
              <td className="py-2 pr-3">{new Date(e.occurredAt).toLocaleString()}</td>
              <td className="pr-3">{names.get(e.actorUserId) ?? `#${e.actorUserId}`}</td>
              <td className="pr-3">{e.targetUserId ? names.get(e.targetUserId) ?? `#${e.targetUserId}` : "—"}</td>
              <td className="pr-3">{e.action} {e.scope}: {e.subject}</td>
              <td className="pr-3">{show(e.previousValue)} → {show(e.newValue)}</td>
              <td>{e.reason ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
