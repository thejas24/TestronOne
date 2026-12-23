import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3, Bell, Building, Check, ChevronDown, Copy, MinusCircle, MoreHorizontal, Pencil, PlusCircle, FileSpreadsheet, FileText, History, KeyRound, LayoutDashboard, MousePointerClick, Package, Plus, Receipt,
  Search, ShieldCheck, ShieldHalf, Trash2, UserCheck, UserCog, UserRound, Users, UserX, X, type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { APP_MODULES, MODULE_LABELS, type AppModule, type Role } from "@testron/shared";
import { ApiError } from "@/api/errors";
import {
  ADMIN_NEVER_GRANTS, REASON_MODULES, ROLE_LABELS, assignableRoles, createUser, deleteUser, fetchAudit, fetchOpenLeadCount, fetchPermissionUsers,
  fetchUsers, savePermissions, setUserActive, updateUser, type AuditEntry, type PermissionRow, type UserRow,
} from "@/api/users";
import { Field, selectClass } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/company/card-title";
import { Card } from "@/components/ui/card";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordCard, RecordCardList } from "@/components/ui/record-card";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { useSession } from "@/context/session-context";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format-date";
import { notify } from "@/lib/notify";

const message = (e: unknown, fallback: string) => (e instanceof ApiError || e instanceof Error ? e.message : fallback);
const invalidateUsers = (qc: ReturnType<typeof useQueryClient>) => {
  void qc.invalidateQueries({ queryKey: ["users"] });
  void qc.invalidateQueries({ queryKey: ["permission-users"] });
  void qc.invalidateQueries({ queryKey: ["permission-audit"] });
};

const ROLE_ICONS: Record<Role, LucideIcon> = { super_admin: ShieldCheck, admin: ShieldHalf, sales: UserRound, billing: Receipt };
const MODULE_ICONS: Record<AppModule, LucideIcon> = {
  dashboard: LayoutDashboard, leads: Users, reminders: Bell, reports: BarChart3, quotations: FileText, users: UserCog, quotation_sheets: FileSpreadsheet, masters: Package,
};

/** Initials in a round mark. */
function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const text = ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[1]![0] ?? "" : "")).toUpperCase();
  return <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary", size === "lg" ? "size-11 text-base" : "size-8 text-label")}>{text}</span>;
}

function RoleBadge({ role }: { role: Role }) {
  const Icon = ROLE_ICONS[role];
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Icon className="size-4 text-muted-foreground" aria-hidden />{ROLE_LABELS[role]}</span>;
}

function EntityChips({ user, perm }: { user: UserRow; perm: PermissionRow | undefined }) {
  const codes = perm ? perm.entities.map((e) => e.code.toUpperCase()) : user.role === "super_admin" ? ["All"] : [];
  if (!codes.length) return <span className="text-muted-foreground">—</span>;
  return <span className="flex flex-wrap gap-1">{codes.map((c) => <span key={c} className="rounded-md bg-muted px-1.5 py-0.5 text-label font-medium text-muted-foreground">{c}</span>)}</span>;
}

function UserCell({ user, onSelect }: { user: UserRow; onSelect: (id: number) => void }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar name={user.name} />
      <div className="min-w-0">
        <button type="button" className="block max-w-full truncate text-left font-medium text-primary hover:underline" onClick={() => onSelect(user.id)}>{user.name}</button>
        <span className="block truncate text-label text-muted-foreground">{user.email}</span>
      </div>
    </div>
  );
}

const ActiveBadge = ({ active }: { active: boolean }) => <StatusBadge tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</StatusBadge>;

/** A filter select: highlighted when set; the label is also its accessible name. */
function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return <select aria-label={label} className={cn(selectClass, "h-9 w-full sm:w-44", value && "border-primary/60 text-foreground")} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>;
}

/**
 * SPEC-0002-SCR-002 (ADD-003): users, access and permission history on one screen. SPEC-0002-ADD-006
 * layout (like the Companies list): the shared table in a card with search and filters in its
 * toolbar, initials, role icons and entity chips; the chosen user's details and access in the side
 * panel; permission history in the same table. Same API calls, rules and dialogs.
 */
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
  const moduleText = (u: UserRow) => {
    const p = permById.get(u.id);
    return p ? `${p.modules.length} of ${APP_MODULES.length}` : u.role === "super_admin" ? "All" : "—";
  };
  const columns: Array<DataTableColumn<UserRow>> = [
    { id: "user", header: "User", className: "min-w-[14rem]", cell: (u) => <UserCell user={u} onSelect={selectUser} /> },
    { id: "role", header: "Role", className: "whitespace-nowrap", cell: (u) => <RoleBadge role={u.role} /> },
    { id: "entities", header: "Entities", cell: (u) => <EntityChips user={u} perm={permById.get(u.id)} /> },
    { id: "modules", header: "Modules", className: "whitespace-nowrap", cell: (u) => moduleText(u) },
    { id: "status", header: "Status", className: "whitespace-nowrap", cell: (u) => <ActiveBadge active={u.active} /> },
  ];
  const anyFilter = !!(search.trim() || role || state);
  const clearFilters = () => { setSearch(""); setRole(""); setState(""); };
  const toolbar = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input aria-label="Search users" placeholder="Name or email" className="pl-8 pr-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          {search ? (
            <button type="button" aria-label="Clear search" className="absolute right-2 top-2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setSearch("")}><X className="size-4" aria-hidden /></button>
          ) : null}
        </div>
        <FilterSelect label="Filter by role" value={role} onChange={setRole}>
          <option value="">All Roles</option>
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </FilterSelect>
        <FilterSelect label="Filter by status" value={state} onChange={setState}>
          <option value="">Active and Inactive</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </FilterSelect>
      </div>
      {anyFilter ? (
        <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          <span>{rows.length} {rows.length === 1 ? "user matches" : "users match"}</span>
          <Button variant="ghost" size="sm" onClick={clearFilters}>Clear Filters</Button>
        </div>
      ) : null}
    </>
  );
  const empty = <EmptyState icon={UserCog} title="No users found" description="Change the search or filters." action={anyFilter ? <Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button> : undefined} />;
  if (!actor) return null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        title={users.data ? `Users · ${users.data.users.length}` : "Users"}
        description="Create staff accounts, set their access and review permission changes."
        actions={tab === "users" ? <Button onClick={() => setCreating(true)}><Plus aria-hidden />New User</Button> : undefined}
      />
      {isSuper ? (
        <div role="tablist" aria-label="Users sections" className="inline-flex w-fit rounded-md border border-border bg-muted/40 p-0.5">
          {([["users", "Users", Users], ["history", "Permission History", History]] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={cn("inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-button font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", tab === id && "bg-card text-foreground shadow-subtle")}
              onClick={() => setTab(id)}
            >
              <Icon className="size-4" aria-hidden />{label}
            </button>
          ))}
        </div>
      ) : null}

      {tab === "history" && isSuper ? <HistoryTable names={new Map((users.data?.users ?? []).map((u) => [u.id, u.name]))} /> : null}

      {tab === "users" ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="flex min-w-0 flex-col gap-3">
            {users.isError ? <p role="alert" className="text-danger-foreground">Could not load users. {message(users.error, "")}</p> : null}
            {narrow ? (
              <>
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-subtle">{toolbar}</div>
                {users.isLoading ? <LoadingState label="Loading users…" /> : rows.length === 0 ? empty : (
                  <RecordCardList label="Users">
                    {rows.map((u) => (
                      <RecordCard
                        key={u.id}
                        className={u.id === selectedId ? "border-primary" : undefined}
                        onClick={() => selectUser(u.id)}
                        title={<UserCell user={u} onSelect={selectUser} />}
                        badge={<ActiveBadge active={u.active} />}
                        fields={[["Role", <RoleBadge key="r" role={u.role} />], ["Entities", <EntityChips key="e" user={u} perm={permById.get(u.id)} />], ["Modules", moduleText(u)]]}
                      />
                    ))}
                  </RecordCardList>
                )}
              </>
            ) : (
              <DataTable
                label="Users"
                columns={columns}
                rows={rows}
                getRowId={(u) => String(u.id)}
                onRowClick={(u) => selectUser(u.id)}
                selectedId={selectedId === null ? undefined : String(selectedId)}
                loading={users.isLoading}
                empty={empty}
                toolbar={toolbar}
              />
            )}
          </div>
          <div ref={panelRef} className="scroll-mt-16 lg:sticky lg:top-4">
            {selected ? (
              <UserPanel key={selected.id} user={selected} perm={permById.get(selected.id)} allUsers={users.data?.users ?? []} entities={permissions.data?.entities ?? []} onPassword={setShownPassword} />
            ) : (
              <Card className="flex flex-col items-center gap-2 py-10 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"><MousePointerClick className="size-5" aria-hidden /></span>
                <p className="text-table text-muted-foreground">Select a user to edit details and access.</p>
              </Card>
            )}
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
  const [editing, setEditing] = useState(false);
  const roles = assignableRoles(actor!.role);
  const save = useMutation({
    mutationFn: () => updateUser(user.id, { name: name.trim(), email: email.trim(), role, active: user.active }),
    onSuccess: () => { notify.success("User saved"); setEditing(false); invalidateUsers(qc); },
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
  const startEdit = () => { setName(user.name); setEmail(user.email); setRole(user.role); setError(""); setEditing(true); };
  const menu = canManage ? [
    { key: "reset", label: "Reset Password", icon: KeyRound, run: () => { setError(""); reset.mutate(); }, destructive: false },
    !isSelf && user.active ? { key: "deactivate", label: "Deactivate", icon: UserX, run: () => setDeactivating(true), destructive: true } : null,
    !isSelf && !user.active ? { key: "activate", label: "Activate", icon: UserCheck, run: () => { setError(""); activate.mutate(); }, destructive: false } : null,
    isSuper && !isSelf && !user.active ? { key: "delete", label: "Delete User", icon: Trash2, run: () => setDeleting(true), destructive: true } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null) : [];
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex items-start gap-3">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-card-heading font-semibold text-foreground">{user.name}</h2>
            <p className="truncate text-label text-muted-foreground">{user.email}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-3 text-table"><RoleBadge role={user.role} /><ActiveBadge active={user.active} />{isSelf ? <span className="text-label text-muted-foreground">You</span> : null}</p>
          </div>
          {menu.length > 0 ? (
            <DropdownMenu trigger={<span className="flex h-8 items-center gap-1 rounded-md bg-secondary px-2.5 text-table font-medium text-secondary-foreground hover:bg-secondary/80"><MoreHorizontal className="size-4" aria-hidden />More<ChevronDown className="size-3.5" aria-hidden /></span>}>
              {menu.map((m) => <DropdownMenuItem key={m.key} variant={m.destructive ? "destructive" : "default"} disabled={(m.key === "reset" && reset.isPending) || (m.key === "activate" && activate.isPending)} onSelect={m.run}><m.icon className="size-4" aria-hidden />{m.label}</DropdownMenuItem>)}
            </DropdownMenu>
          ) : null}
        </div>
        {error && !editing ? <p role="alert" className="mt-2 text-danger-foreground">{error}</p> : null}
      </Card>
      <Card>
        <CardTitle icon={UserRound} action={!editing && canManage ? <Button size="sm" variant="ghost" aria-label="Edit details" onClick={startEdit}><Pencil aria-hidden />Edit</Button> : null}>Details</CardTitle>
        {editing ? (
          <form className="mt-3 flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); save.mutate(); }}>
            <Field label="Name" htmlFor="u-name"><Input id="u-name" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Email" htmlFor="u-email"><Input id="u-email" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="Role" htmlFor="u-role">
              <select id="u-role" className={selectClass} disabled={isSelf} value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {(roles.includes(user.role) ? roles : [user.role, ...roles]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </Field>
            {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={save.isPending}><Check aria-hidden />{save.isPending ? "Saving…" : "Save"}</Button>
              <Button type="button" variant="secondary" onClick={() => { setEditing(false); setError(""); }}><X aria-hidden />Cancel</Button>
            </div>
          </form>
        ) : (
          <dl className="mt-3 grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-table">
            <dt className="text-muted-foreground">Name</dt><dd className="truncate">{user.name}</dd>
            <dt className="text-muted-foreground">Email</dt><dd className="truncate">{user.email}</dd>
            <dt className="text-muted-foreground">Role</dt><dd><RoleBadge role={user.role} /></dd>
          </dl>
        )}
        {!canManage ? <p className="mt-3 text-label text-muted-foreground">{isSelf ? "Use My Profile to change your own details." : "Only a Super Admin can manage Admin and Super Admin accounts."}</p> : null}
      </Card>
      <AccessCard user={user} perm={perm} canManage={canManage && !isSelf} entities={entities} />
      {deactivating ? <DeactivateDialog user={user} others={allUsers.filter((u) => u.active && u.id !== user.id)} onClose={() => setDeactivating(false)} /> : null}
      {deleting ? <DeleteDialog user={user} onClose={() => setDeleting(false)} /> : null}
    </div>
  );
}

/** A checkbox row: tinted when ticked, dimmed when locked. */
const tileClass = (on: boolean, locked: boolean) => cn(
  "flex items-center gap-2.5 rounded-md border px-3 py-2 text-table transition-colors",
  on ? "border-primary/40 bg-primary/5" : "border-border",
  locked ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:bg-accent/40",
);

function AccessCard({ user, perm, canManage, entities }: { user: UserRow; perm: PermissionRow | undefined; canManage: boolean; entities: { id: number; code: string; name: string }[] }) {
  const { user: actor } = useSession();
  const qc = useQueryClient();
  const isSuper = actor!.role === "super_admin";
  const [entityIds, setEntityIds] = useState<number[]>(perm?.entityIds ?? []);
  const [modules, setModules] = useState<AppModule[]>(perm?.modules ?? []);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const resetForm = () => { setEntityIds(perm?.entityIds ?? []); setModules(perm?.modules ?? []); setReason(""); setError(""); };
  useEffect(() => { setEntityIds(perm?.entityIds ?? []); setModules(perm?.modules ?? []); }, [perm]);
  // Admin may tick only modules the Admin holds, and never users, masters or quotation_sheets.
  const grantable = (m: AppModule) => isSuper || (actor!.modules.includes(m) && !ADMIN_NEVER_GRANTS.includes(m));
  const changedModules = APP_MODULES.filter((m) => modules.includes(m) !== (perm?.modules ?? []).includes(m));
  const entitiesChanged = JSON.stringify([...entityIds].sort()) !== JSON.stringify([...(perm?.entityIds ?? [])].sort());
  const needsReason = entitiesChanged || changedModules.some((m) => REASON_MODULES.includes(m));
  const dirty = entitiesChanged || changedModules.length > 0;
  const save = useMutation({
    mutationFn: () => savePermissions(user.id, { entityIds, modules, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    onSuccess: () => { notify.success("Access saved"); setReason(""); setEditing(false); invalidateUsers(qc); },
    onError: (e) => setError(message(e, "Could not save access")),
  });
  const superTarget = user.role === "super_admin";
  return (
    <Card>
      <CardTitle icon={ShieldCheck} action={perm && canManage && !superTarget && !editing ? <Button size="sm" variant="ghost" onClick={() => { resetForm(); setEditing(true); }}><Pencil aria-hidden />Edit Access</Button> : null}>Access</CardTitle>
      {!perm ? <p className="mt-2 text-table text-muted-foreground">{superTarget ? "A Super Admin has every entity and module." : "Access for this account is managed by a Super Admin."}</p> : !editing ? (
        <div className="mt-3 flex flex-col gap-3 text-table">
          <div className="flex flex-wrap items-center gap-2"><span className="w-16 text-label text-muted-foreground">Entities</span><EntityChips user={user} perm={perm} /></div>
          <div className="flex items-start gap-2">
            <span className="w-16 shrink-0 pt-0.5 text-label text-muted-foreground">Modules</span>
            <div className="min-w-0">
              {perm.modules.length ? (
                <ul aria-label="Granted modules" className="flex flex-wrap gap-1.5">
                  {APP_MODULES.filter((m) => perm.modules.includes(m)).map((m) => {
                    const Icon = MODULE_ICONS[m];
                    return <li key={m} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-label"><Icon className="size-3.5 text-muted-foreground" aria-hidden />{MODULE_LABELS[m]}</li>;
                  })}
                </ul>
              ) : <span className="text-muted-foreground">None</span>}
              <p className="mt-1 text-label text-muted-foreground">{perm.modules.length} of {APP_MODULES.length} modules</p>
            </div>
          </div>
        </div>
      ) : (
        <form className="mt-3 flex flex-col gap-3" onSubmit={(ev) => { ev.preventDefault(); setError(""); save.mutate(); }}>
          {isSuper ? (
            <fieldset className="flex flex-col gap-1.5"><legend className="mb-1.5 text-label text-muted-foreground">Entities</legend>
              {entities.map((e) => (
                <label key={e.id} className={tileClass(entityIds.includes(e.id), !canManage || superTarget)}>
                  <input type="checkbox" className="size-4 accent-[var(--color-primary)]" disabled={!canManage || superTarget} checked={entityIds.includes(e.id)} onChange={(ev) => setEntityIds(ev.target.checked ? [...entityIds, e.id] : entityIds.filter((x) => x !== e.id))} />
                  <Building className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{e.name} ({e.code.toUpperCase()})</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-table"><span className="text-label text-muted-foreground">Entities</span><EntityChips user={user} perm={perm} /></div>
          )}
          <fieldset className="grid gap-1.5 sm:grid-cols-2"><legend className="mb-1.5 text-label text-muted-foreground">Modules</legend>
            {APP_MODULES.map((m) => {
              const Icon = MODULE_ICONS[m];
              const locked = !canManage || superTarget || !grantable(m);
              return (
                <label key={m} className={tileClass(modules.includes(m), locked)} title={!grantable(m) && canManage ? "Only a Super Admin can grant this module" : undefined}>
                  <input type="checkbox" className="size-4 accent-[var(--color-primary)]" disabled={locked} checked={modules.includes(m)} onChange={(ev) => setModules(ev.target.checked ? [...modules, m] : modules.filter((x) => x !== m))} />
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 truncate">{MODULE_LABELS[m]}</span>
                </label>
              );
            })}
          </fieldset>
          {canManage && dirty && needsReason ? (
            <Field label="Reason (required for this change)" htmlFor="a-reason"><Input id="a-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          ) : null}
          {error ? <p role="alert" className="text-danger-foreground">{error}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={!dirty || save.isPending || (needsReason && !reason.trim())}><ShieldCheck aria-hidden />{save.isPending ? "Saving…" : "Save Access"}</Button>
            <Button type="button" variant="secondary" onClick={() => { resetForm(); setEditing(false); }}><X aria-hidden />Cancel</Button>
          </div>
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

type AuditRow = AuditEntry;
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** One permission change in plain words; unknown shapes fall back to "scope: subject". */
export function describeChange(e: AuditRow): string {
  const verb = e.action === "grant" ? "Granted" : e.action === "revoke" ? "Removed" : e.action;
  if (e.scope === "module") return `${verb} ${MODULE_LABELS[e.subject as AppModule] ?? e.subject} module`;
  if (e.scope === "entity") return `${verb} ${e.subject.toUpperCase()} entity`;
  if (e.scope === "user" && e.subject === "account deleted") {
    const before = obj(e.previousValue);
    const role = typeof before.role === "string" ? ROLE_LABELS[before.role as Role] ?? before.role : "";
    return `Deleted account${role ? ` (${role})` : ""}`;
  }
  return `${e.scope}: ${e.subject}`;
}

/** Permission changes, newest first (Super Admin only), in plain words, with a user filter. */
function HistoryTable({ names }: { names: Map<number, string> }) {
  const audit = useQuery({ queryKey: ["permission-audit"], queryFn: ({ signal }) => fetchAudit(undefined, signal) });
  const [who, setWho] = useState("");
  if (audit.isError) return <p role="alert" className="text-danger-foreground">Could not load history. {message(audit.error, "")}</p>;
  const entries = audit.data?.entries ?? [];
  // A deleted user is no longer listed; their email is kept on the deletion entry.
  const deletedEmail = new Map(entries.filter((e) => e.scope === "user" && e.targetUserId).map((e) => [e.targetUserId!, String(obj(e.previousValue).email ?? "")]));
  const name = (id: number | null) => (id ? names.get(id) ?? (deletedEmail.get(id) || `#${id}`) : "—");
  const targets = [...new Set(entries.map((e) => e.targetUserId).filter((id): id is number => id !== null))].sort((a, b) => name(a).localeCompare(name(b)));
  const rows = who ? entries.filter((e) => String(e.targetUserId) === who) : entries;
  const columns: Array<DataTableColumn<AuditRow>> = [
    { id: "when", header: "When", className: "whitespace-nowrap", cell: (e) => formatDateTime(e.occurredAt) },
    { id: "user", header: "User", className: "whitespace-nowrap", cell: (e) => name(e.targetUserId) },
    {
      id: "change", header: "Change", cell: (e) => (
        <span className="inline-flex items-center gap-2">
          {e.scope === "user" ? <Trash2 className="size-4 shrink-0 text-destructive" aria-hidden />
            : e.action === "revoke" ? <MinusCircle className="size-4 shrink-0 text-warning-foreground" aria-hidden />
            : <PlusCircle className="size-4 shrink-0 text-success-foreground" aria-hidden />}
          <span>{describeChange(e)}</span>
        </span>
      ),
    },
    { id: "by", header: "By", className: "whitespace-nowrap", cell: (e) => name(e.actorUserId) },
    { id: "reason", header: "Reason", className: "max-w-[18rem] break-words", cell: (e) => e.reason ?? <span className="text-muted-foreground">—</span> },
  ];
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect label="Filter history by user" value={who} onChange={setWho}>
        <option value="">All Users</option>
        {targets.map((id) => <option key={id} value={id}>{name(id)}</option>)}
      </FilterSelect>
      <span className="text-label text-muted-foreground">{rows.length} {rows.length === 1 ? "change" : "changes"}</span>
    </div>
  );
  return (
    <DataTable
      label="Permission history"
      columns={columns}
      rows={rows}
      getRowId={(e) => String(e.id)}
      loading={audit.isLoading}
      toolbar={entries.length ? toolbar : undefined}
      empty={<EmptyState icon={History} title="No permission changes yet" description="Every grant and revoke is recorded here." />}
    />
  );
}
