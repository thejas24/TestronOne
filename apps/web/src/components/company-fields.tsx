import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { fetchMasterList } from "@/api/companies";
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
