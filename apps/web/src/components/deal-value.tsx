import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { DEAL_CURRENCIES, formatDealValue, minorToInput, parseDealValue, type Lead } from "@testron/shared";
import { ApiError } from "@/api/errors";
import { setLeadDealValue } from "@/api/leads";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/context/session-context";
import { notify } from "@/lib/notify";

/** SPEC-0004-ADD-006: the entity's own currency is the first choice (UAE → AED, India → INR). */
export function useDefaultDealCurrency(): string {
  const { entities, activeEntityId } = useSession();
  const code = entities.find((e) => e.id === activeEntityId)?.code;
  return code === "india" ? "INR" : "AED";
}

export type DealDraft = { value: string; currency: string };

export function dealDraftOf(lead: Pick<Lead, "dealValueMinor" | "dealCurrency">, fallbackCurrency: string): DealDraft {
  return { value: lead.dealValueMinor == null ? "" : minorToInput(lead.dealValueMinor), currency: lead.dealCurrency ?? fallbackCurrency };
}

/** Error text for a draft, or null when it may be sent. An empty value is allowed only when optional. */
export function dealDraftError(draft: DealDraft, required: boolean): string | null {
  if (draft.value.trim() === "") return required ? "Enter the deal value." : null;
  const parsed = parseDealValue(draft.value);
  return parsed.ok ? null : parsed.error;
}

/** Value box and currency select, used when marking Won (required) or Lost (optional). */
export function DealValueFields({ draft, onChange, required, error, idPrefix }: { draft: DealDraft; onChange: (d: DealDraft) => void; required: boolean; error?: string | null; idPrefix: string }) {
  const label = required ? "Deal Value" : "Estimated Deal Value (optional)";
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-end gap-2">
        <select aria-label="Currency" className="h-9 rounded-md border border-input bg-background px-2 text-table" value={draft.currency} onChange={(e) => onChange({ ...draft, currency: e.target.value })}>
          {(DEAL_CURRENCIES as readonly string[]).includes(draft.currency) ? null : <option value={draft.currency}>{draft.currency}</option>}
          {DEAL_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <Input id={`${idPrefix}-deal`} aria-label={label} placeholder={label} inputMode="decimal" className="w-48" value={draft.value} aria-invalid={error ? true : undefined} onChange={(e) => onChange({ ...draft, value: e.target.value })} />
      </span>
      {error ? <span role="alert" className="text-label text-danger-foreground">{error}</span> : null}
    </div>
  );
}

/** Won/lost lead: the recorded value, with an Edit button that corrects it (PATCH deal-value). */
export function DealValueRow({ lead, entityId }: { lead: Lead; entityId: number }) {
  const qc = useQueryClient();
  const fallback = useDefaultDealCurrency();
  const [draft, setDraft] = useState<DealDraft | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const won = lead.status === "won";
  // SPEC-0004-ADD-015: on a closed lead the deal value is corrected by Admin and Super Admin only.
  const { user } = useSession();
  const canEdit = user?.role === "admin" || user?.role === "super_admin";
  const save = useMutation({
    mutationFn: (d: DealDraft) => setLeadDealValue(entityId, lead.id, { dealValue: d.value.trim(), dealCurrency: d.currency }),
    onSuccess: () => { setDraft(null); setServerError(null); notify.success("Deal value saved"); void qc.invalidateQueries({ queryKey: ["lead", lead.id] }); void qc.invalidateQueries({ queryKey: ["company-business"] }); },
    onError: (e) => { if (e instanceof ApiError && e.field) setServerError(e.message); else notify.error("Could not save the deal value", e instanceof Error ? e.message : undefined); },
  });
  if (lead.status !== "won" && lead.status !== "lost") return null;
  const label = won ? "Deal Value" : "Estimated Deal Value";
  const shown = lead.dealValueMinor != null && lead.dealCurrency ? formatDealValue(lead.dealValueMinor, lead.dealCurrency) : "Value not recorded";
  if (!draft) {
    return (
      <p className="mt-2 flex flex-wrap items-center gap-2 text-table" data-testid="deal-value">
        <span className="text-muted-foreground">{label}:</span>
        <span className={lead.dealValueMinor == null ? "text-muted-foreground" : "font-medium"}>{shown}</span>
        {canEdit ? <Button size="sm" variant="ghost" onClick={() => { setServerError(null); setDraft(dealDraftOf(lead, fallback)); }}><Pencil className="size-4" aria-hidden /> Edit</Button> : null}
      </p>
    );
  }
  const error = serverError ?? dealDraftError(draft, won);
  return (
    <form className="mt-2 flex flex-wrap items-start gap-2" aria-label="Edit deal value" onSubmit={(e) => { e.preventDefault(); if (!dealDraftError(draft, won)) save.mutate(draft); }}>
      <DealValueFields idPrefix="edit" draft={draft} onChange={(d) => { setServerError(null); setDraft(d); }} required={won} error={draft.value ? error : serverError} />
      <Button type="button" size="sm" variant="secondary" onClick={() => setDraft(null)}>Cancel</Button>
      <Button type="submit" size="sm" disabled={!!dealDraftError(draft, won) || save.isPending}>{save.isPending ? "Saving…" : "Save Value"}</Button>
    </form>
  );
}
