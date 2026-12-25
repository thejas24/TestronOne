import { apiRequest } from "./http";

/** SPEC-0012-ADD-003: machine models with a ready BOM (apps/api/src/routes/machineModels.ts). Every call names the active entity. */

const q = (entityId: number) => `entityId=${entityId}`;

export type ModelLineProductView = {
  id: number;
  code: string;
  description: string;
  source: "in_house" | "bought_in";
  make: string;
  model: string;
  assembly: string;
  active: boolean;
  confirmed: boolean;
  /** Admin and Super Admin only. */
  costs?: Record<string, number>;
  prices?: Record<string, number>;
};

export type ModelLineView = {
  id: number;
  position: number;
  grp: string;
  productId: number | null;
  item: string;
  spec: string;
  qty: string;
  unit: string;
  optional: boolean;
  note: string;
  product: ModelLineProductView | null;
};

export type ModelStandard = { currency: string; costMinor: number; priceMinor: number; marginMinor: number; unknownLines: number };

export type MachineModelView = {
  id: number;
  entityId: number;
  code: string;
  name: string;
  description: string;
  industryCodes: string[];
  summary: string;
  spec: string;
  confirmed: boolean;
  active: boolean;
  version: number;
  updatedAt: string;
  lines: ModelLineView[];
  /** Admin and Super Admin only. */
  standard?: ModelStandard;
};

export type ModelLineInput = { grp: string; productId: number | null; item: string; spec: string; qty: string; unit: string; optional: boolean; note: string };
export type ModelInput = { code: string; name: string; description: string; industryCodes: string[]; summary: string; spec: string; confirmed: boolean; lines: ModelLineInput[] };
export type ModelHistoryEntry = { id: number; version: number; action: string; by: string; at: string; before: unknown; after: unknown };

export const fetchMachineModels = (entityId: number, opts: { all?: boolean; industry?: string } = {}, signal?: AbortSignal) =>
  apiRequest<{ models: MachineModelView[] }>(`/api/machine-models?${q(entityId)}${opts.all ? "&all=1" : ""}${opts.industry ? `&industry=${encodeURIComponent(opts.industry)}` : ""}`, { signal });

export const fetchMachineModel = (entityId: number, id: number, signal?: AbortSignal, any = false) =>
  apiRequest<{ model: MachineModelView }>(`/api/machine-models/${id}?${q(entityId)}${any ? "&any=1" : ""}`, { signal });

export const createMachineModel = (entityId: number, body: ModelInput) =>
  apiRequest<{ model: MachineModelView }>(`/api/machine-models?${q(entityId)}`, { method: "POST", body });

export const updateMachineModel = (entityId: number, id: number, body: Partial<ModelInput> & { version: number; active?: boolean }) =>
  apiRequest<{ model: MachineModelView }>(`/api/machine-models/${id}?${q(entityId)}`, { method: "PATCH", body });

export const fetchModelHistory = (entityId: number, id: number, signal?: AbortSignal) =>
  apiRequest<{ history: ModelHistoryEntry[] }>(`/api/machine-models/${id}/history?${q(entityId)}`, { signal });

export const copyMachineModel = (entityId: number, id: number, body: { code: string; name: string } | { targetEntityId: number }) =>
  apiRequest<{ model: MachineModelView }>(`/api/machine-models/${id}/copy?${q(entityId)}`, { method: "POST", body });

export const lineInputOf = (l: ModelLineView): ModelLineInput => ({ grp: l.grp, productId: l.productId, item: l.item, spec: l.spec, qty: l.qty, unit: l.unit, optional: l.optional, note: l.note });

export const minorText = (minor: number, currency: string) => `${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${currency}`;
