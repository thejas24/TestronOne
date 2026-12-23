import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useState } from "react";
import { LEAD_STATUS_LABELS, LOST_REASONS, LOST_REASON_LABELS, minorToInput, requiresLostReason, type LeadStatus, type LeadWorkspace } from "@testron/shared";
import { changeLeadStatus } from "@/api/leads";
import { Field, selectClass, useMasterValues } from "@/components/company-fields";
import { DealValueFields, dealDraftError, useDefaultDealCurrency, type DealDraft } from "@/components/deal-value";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { LEAD_STATUS_TONE } from "@/lib/lead-status-tone";
import { notify } from "@/lib/notify";

/**
 * CHG-000043: the lead status change, moved from an inline form into a dialog. Same fields and rules (SPEC-0004, SPEC-0004-ADD-006).
 * CHG-000060: Won is no longer offered here (only the Approved quotation outcome wins a lead), so the only closing choice is Lost.
 */
export function StatusDialog({ lead, entityId, onClose }: { lead: LeadWorkspace; entityId: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [nextStatus, setNextStatus] = useState("");
  const [lostReason, setLostReason] = useState("");
  const [reason, setReason] = useState("");
  const defaultCurrency = useDefaultDealCurrency();
  const [deal, setDeal] = useState<DealDraft | null>(null);
  const lostReasons = useMasterValues("lostReason") ?? LOST_REASONS.map((code) => ({ code, label: LOST_REASON_LABELS[code] }));
  const closing = nextStatus === "lost";
  const dealNow: DealDraft = deal ?? { value: lead.dealValueMinor != null ? minorToInput(lead.dealValueMinor) : "", currency: lead.dealCurrency ?? defaultCurrency };
  const dealError = closing ? dealDraftError(dealNow, false) : null;
  const status = useMutation({
    mutationFn: () => changeLeadStatus(entityId, lead.id, { status: nextStatus, ...(reason.trim() ? { reason: reason.trim() } : {}), ...(nextStatus === "lost" ? { lostReason } : {}), ...(closing ? { dealValue: dealNow.value.trim(), dealCurrency: dealNow.currency } : {}) }),
    onSuccess: () => {
      notify.success("Status updated");
      void qc.invalidateQueries({ queryKey: ["lead", lead.id] });
      void qc.invalidateQueries({ queryKey: ["leads"] });
      void qc.invalidateQueries({ queryKey: ["company-business"] });
      onClose();
    },
    onError: (e) => notify.error("Could not change status", e instanceof Error ? e.message : undefined),
  });
  const blocked = !nextStatus || (nextStatus === "lost" && !lostReason) || !!dealError || status.isPending;
  return (
    <Dialog open onClose={onClose} size="md" title="Update Status" description={<span className="flex items-center gap-2">Now <StatusBadge tone={LEAD_STATUS_TONE[lead.status]}>{LEAD_STATUS_LABELS[lead.status]}</StatusBadge></span>}>
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!blocked) status.mutate(); }}>
        <Field label="New Status" htmlFor="st-next">
          <select id="st-next" aria-label="New status" className={selectClass} value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
            <option value="">Change status to…</option>
            {lead.allowedTransitions.map((s: LeadStatus) => <option key={s} value={s}>{LEAD_STATUS_LABELS[s]}</option>)}
          </select>
        </Field>
        {nextStatus && requiresLostReason(nextStatus as LeadStatus) ? (
          <Field label="Lost Reason" htmlFor="st-lost">
            <select id="st-lost" aria-label="Lost reason" className={selectClass} value={lostReason} onChange={(e) => setLostReason(e.target.value)}>
              <option value="">Select reason…</option>
              {lostReasons.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
            </select>
          </Field>
        ) : null}
        {closing ? <DealValueFields idPrefix="status" draft={dealNow} onChange={setDeal} required={false} error={dealNow.value ? dealError : null} /> : null}
        <Field label="Reason or Note (optional)" htmlFor="st-reason">
          <Input id="st-reason" aria-label="Reason (if asked)" placeholder="Why the status changes, if needed" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}><X aria-hidden />Cancel</Button>
          <Button type="submit" disabled={blocked}><Check aria-hidden />{status.isPending ? "Saving…" : "Save Status"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
