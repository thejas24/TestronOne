import type { AppModule, ManagedUser, Role } from "@testron/shared";
import { apiRequest } from "./http";

/** Mirrors apps/api/src/routes/users.ts and permissions.ts (SPEC-0002-ADD-003). */
export type UserRow = ManagedUser;
export type PermissionEntity = { id: number; code: string; name: string };
export type PermissionRow = { id: number; name: string; email: string; role: Role; active: boolean; entityIds: number[]; entities: PermissionEntity[]; modules: AppModule[] };
export type AuditEntry = {
  id: number; occurredAt: string; actorUserId: number; targetUserId: number | null; entityId: number | null;
  scope: string; action: string; subject: string; previousValue: unknown; newValue: unknown; reason: string | null;
};

export const ROLE_LABELS: Record<Role, string> = { super_admin: "Super Admin", admin: "Admin", sales: "Sales", billing: "Billing" };
/** Roles an actor may assign (G1): Super Admin any role, Admin only Sales and Billing. */
export const assignableRoles = (actorRole: Role): Role[] => (actorRole === "super_admin" ? ["sales", "billing", "admin", "super_admin"] : ["sales", "billing"]);
/** Modules only a Super Admin may grant, plus those that always need a reason. */
export const ADMIN_NEVER_GRANTS: AppModule[] = ["users", "masters", "quotation_sheets"];
export const REASON_MODULES: AppModule[] = ["users", "masters", "quotation_sheets"];

export const fetchUsers = (signal?: AbortSignal) => apiRequest<{ users: UserRow[] }>("/api/users", { signal });
export const fetchPermissionUsers = (signal?: AbortSignal) => apiRequest<{ users: PermissionRow[]; entities: PermissionEntity[] }>("/api/permissions/users", { signal });
export const fetchAudit = (userId?: number, signal?: AbortSignal) =>
  apiRequest<{ entries: AuditEntry[] }>(`/api/permissions/audit?limit=200${userId ? `&userId=${userId}` : ""}`, { signal });
export const fetchOpenLeadCount = (id: number, signal?: AbortSignal) => apiRequest<{ count: number }>(`/api/users/${id}/open-leads`, { signal });
export const createUser = (body: { name: string; email: string; role: Role }) =>
  apiRequest<{ user: UserRow; temporaryPassword: string }>("/api/users", { method: "POST", body });
export const updateUser = (id: number, body: { name: string; email: string; role: Role; active: boolean; resetPassword?: boolean; reassignLeadsTo?: number }) =>
  apiRequest<{ user: UserRow; temporaryPassword?: string }>(`/api/users/${id}`, { method: "PATCH", body });
export const setUserActive = (id: number, body: { reassignLeadsTo?: number }) =>
  apiRequest<{ user: UserRow }>(`/api/users/${id}/active`, { method: "PATCH", body });
/** SPEC-0002-ADD-004: Super Admin only, deactivated users only. */
export const deleteUser = (id: number) =>
  apiRequest<{ deleted: true; leadsMoved: number; companiesMoved?: number; enquiriesMoved?: number }>(`/api/users/${id}`, { method: "DELETE" });
export const savePermissions =(id: number, body: { entityIds: number[]; modules: AppModule[]; reason?: string }) =>
  apiRequest<{ user: PermissionRow }>(`/api/permissions/users/${id}`, { method: "PUT", body });
