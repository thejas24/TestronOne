import { useQuery } from "@tanstack/react-query";
import { useCallback, type ReactNode } from "react";
import { COUNTRIES, findCountry, type MasterListCategory } from "@testron/shared";
import { fetchMasterList } from "@/api/companies";
import { fetchListValues } from "@/api/masters";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? <p role="alert" className="text-label text-danger-foreground">{error}</p> : null}
    </div>
  );
}

export const selectClass =
  "h-9 w-full rounded-md border border-border bg-card px-3 text-table text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Industry / classification: a configurable master list (Rule 016). Until the list is seeded it is a free-text box. */
export function MasterField({ id, label, category, value, onChange, error, disabled }: {
  id: string; label: string; category: "industry" | "companyClassification"; value: string;
  onChange: (v: string) => void; error?: string; disabled?: boolean;
}) {
  const { data } = useQuery({ queryKey: ["master-list", category], queryFn: ({ signal }) => fetchMasterList(category, signal), staleTime: 60_000 });
  const values = data?.values ?? [];
  const known = values.some((v) => v.code === value);
  return (
    <Field label={label} htmlFor={id} error={error}>
      {values.length > 0 ? (
        <select id={id} className={selectClass} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">Not set</option>
          {!known && value ? <option value={value}>{value} (inactive)</option> : null}
          {values.map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
        </select>
      ) : (
        <Input id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}

/**
 * SPEC-0019-ADD-001 R4: country from the fixed list. A text box with a searchable list, so typing
 * "kor" offers South Korea and North Korea. An old free-text value is kept until it is changed.
 */
export function CountryField({ id, label = "Country", value, onChange, error, disabled, original, required }: {
  id: string; label?: string; value: string; onChange: (v: string) => void; error?: string; disabled?: boolean; original?: string; required?: boolean;
}) {
  const listId = `${id}-countries`;
  const unknown = value.trim() !== "" && value !== original && !findCountry(value);
  return (
    <Field label={label} htmlFor={id} error={error ?? (unknown ? "Choose a country from the list." : undefined)}>
      <Input
        id={id}
        list={listId}
        autoComplete="off"
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => { const match = findCountry(value); if (match && match.name !== value) onChange(match.name); }}
      />
      <datalist id={listId}>
        {COUNTRIES.map((c) => <option key={c.key} value={c.name} />)}
      </datalist>
      {value && value === original && !findCountry(value) ? <p className="text-label text-warning-foreground">"{value}" is not in the country list. Choose one when you next edit.</p> : null}
    </Field>
  );
}

/** Values of a master list for labels (`all` includes retired values) or for choosing. */
export function useMasterValues(category: MasterListCategory, all = false) {
  return useQuery({ queryKey: ["master-list", category, all ? "all" : "active"], queryFn: ({ signal }) => fetchListValues(category, all, signal), staleTime: 60_000 }).data?.values;
}

/** SPEC-0017-ADD-002: code → label for display, retired values included; an unknown code is shown as stored. */
export function useMasterLabel(category: MasterListCategory) {
  const all = useMasterValues(category, true);
  // Stable while the list is unchanged, so callers can memoise on it (CHG-000088).
  return useCallback((code: string) => (code ? all?.find((v) => v.code === code)?.label ?? code : ""), [all]);
}

/** A select of active values of a master list, keeping a retired value that is already stored. */
export function MasterSelect({ id, label, category, value, onChange, error, disabled, emptyLabel = "Not set" }: {
  id: string; label: string; category: MasterListCategory; value: string; onChange: (v: string) => void; error?: string; disabled?: boolean; emptyLabel?: string;
}) {
  const active = useMasterValues(category) ?? [];
  const all = useMasterValues(category, true) ?? [];
  const stored = value && !active.some((v) => v.code === value) ? all.find((v) => v.code === value)?.label ?? value : null;
  return (
    <Field label={label} htmlFor={id} error={error}>
      <select id={id} className={selectClass} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">{emptyLabel}</option>
        {stored ? <option value={value}>{stored} (retired)</option> : null}
        {active.map((v) => <option key={v.code} value={v.code}>{v.label}</option>)}
      </select>
    </Field>
  );
}
