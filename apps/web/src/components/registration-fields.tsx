import { useQuery } from "@tanstack/react-query";
import { checkRegNumber, findCountry, normaliseRegNumber, registrationTypesFor } from "@testron/shared";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { fetchDuplicates } from "@/api/companies";
import { Field, selectClass, useMasterValues } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";

/**
 * SPEC-0017-ADD-004: tax and registration numbers. Types come from the Masters Registration Types
 * list (SPEC-0019-ADD-002): the company's country's own types first, then the any-country ones.
 */
export type RegistrationDraft = { type: string; number: string; expiresAt: string };
export const emptyRegistration = (): RegistrationDraft => ({ type: "", number: "", expiresAt: "" });

export function useRegistrationTypes(country: string) {
  const all = useMasterValues("registrationType", true);
  const options = registrationTypesFor((all ?? []).filter((v) => v.active), findCountry(country)?.name ?? country);
  const label = (code: string) => all?.find((v) => v.code === code)?.label ?? code;
  return { options, label, loaded: all !== undefined };
}

function useDebounced<T>(value: T, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** One number: Type, Number (format checked as you type) and an optional Expiry Date. */
export function RegistrationRowEditor({ idPrefix, value, onChange, country, error, disabled, onRemove }: {
  idPrefix: string; value: RegistrationDraft; onChange: (next: RegistrationDraft) => void; country: string;
  error?: string; disabled?: boolean; onRemove?: () => void;
}) {
  const { options, label } = useRegistrationTypes(country);
  const offered = options.some((o) => o.code === value.type);
  const formatError = value.type && value.number.trim() ? checkRegNumber(value.type, value.number) : null;
  return (
    <div className="grid grid-cols-1 items-start gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_10rem_auto]">
      <Field label="Type" htmlFor={`${idPrefix}-type`}>
        <select id={`${idPrefix}-type`} className={selectClass} disabled={disabled} value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value })}>
          <option value="">Choose a type</option>
          {value.type && !offered ? <option value={value.type}>{label(value.type)}</option> : null}
          {options.map((o) => <option key={o.code} value={o.code}>{o.label}{o.country ? "" : " (any country)"}</option>)}
        </select>
      </Field>
      <Field label="Number" htmlFor={`${idPrefix}-number`} error={error ?? formatError ?? undefined}>
        <Input id={`${idPrefix}-number`} disabled={disabled} value={value.number} onChange={(e) => onChange({ ...value, number: e.target.value })} />
      </Field>
      <Field label="Expiry Date" htmlFor={`${idPrefix}-expiry`}>
        <Input id={`${idPrefix}-expiry`} type="date" disabled={disabled} value={value.expiresAt} onChange={(e) => onChange({ ...value, expiresAt: e.target.value })} />
      </Field>
      {onRemove ? (
        <div className="flex sm:pt-6">
          <Button type="button" variant="ghost" size="sm" aria-label={`Remove number ${value.number || "row"}`} disabled={disabled} onClick={onRemove}><Trash2 className="size-4" aria-hidden /></Button>
        </div>
      ) : null}
    </div>
  );
}

/** True when every filled row has a type and a well-formed number. */
export function registrationsValid(rows: readonly RegistrationDraft[]) {
  return rows.every((r) => (!r.type && !r.number.trim()) || (r.type && !checkRegNumber(r.type, r.number)));
}

/** "Expired" or "Expires in N days" (within 30 days); nothing otherwise. */
export function ExpiryBadge({ expiresAt, today = new Date() }: { expiresAt: string | null; today?: Date }) {
  if (!expiresAt) return null;
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((Date.parse(`${expiresAt}T00:00:00.000Z`) - start) / 86_400_000);
  if (days < 0) return <StatusBadge tone="danger">Expired</StatusBadge>;
  if (days <= 30) return <StatusBadge tone="warning">{days === 0 ? "Expires today" : `Expires in ${days} day${days === 1 ? "" : "s"}`}</StatusBadge>;
  return null;
}

/** SPEC-0017-ADD-004 R5: warns when a number is already on another company in this entity; never blocks. */
export function NumberDuplicates({ entityId, numbers, excludeId }: { entityId: number | undefined; numbers: string[]; excludeId?: number }) {
  const key = useDebounced(numbers.map(normaliseRegNumber).filter((n) => n.length >= 3).sort().join(","));
  const dup = useQuery({
    queryKey: ["company-number-duplicates", entityId, key, excludeId],
    queryFn: ({ signal }) => fetchDuplicates(entityId!, { numbers: key, excludeId }, signal),
    enabled: entityId !== undefined && key !== "",
  });
  const matches = key ? dup.data?.matches ?? [] : [];
  if (matches.length === 0) return null;
  return (
    <div role="status" className="rounded-md border border-warning-border/40 bg-warning-surface p-3 text-table text-warning-foreground">
      <p className="font-medium">This number is already on another company. You can still continue.</p>
      <ul className="mt-1 list-disc pl-5">
        {matches.map((m) => <li key={m.id}><Link className="underline" to={`/companies/${m.id}`} target="_blank">{m.legalName} ({m.reference})</Link> — {m.reasons.join(", ")}{m.archived ? " · archived" : ""}</li>)}
      </ul>
    </div>
  );
}
