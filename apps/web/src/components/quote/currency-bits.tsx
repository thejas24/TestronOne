import { useMutation } from "@tanstack/react-query";
import { ArrowLeftRight, Coins, PencilLine } from "lucide-react";
import { useState } from "react";
import { normalizeRate, type QuoteState } from "@testron/shared/quotation";
import { changeQuoteCurrency, type QuoteCurrencyInfo } from "@/api/quotes";
import { selectClass } from "@/components/company-fields";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format-date";
import { notify } from "@/lib/notify";
import { WField } from "./quote-ui";

/**
 * SPEC-0005-ADD-004: the quote currency and its exchange rate. The rate is kept on the revision:
 * Masters → Exchange Rates gives the starting rate; it can be changed for this quotation.
 */
export type QuoteMoney = {
  info: QuoteCurrencyInfo;
  flush: () => Promise<void>;
  lockVersion: () => number;
  refresh: () => Promise<void>;
};

/** "1 USD = 3.6725 AED" */
export const rateLine = (currency: string, rate: string, base: string) => `1 ${currency} = ${rate} ${base}`;

export function QuoteCurrencyField({ entityId, quoteId, money, readOnly }: { entityId: number; quoteId: number; state?: QuoteState; money: QuoteMoney; readOnly: boolean }) {
  const { info } = money;
  const [open, setOpen] = useState(false);
  const foreign = info.current !== info.base;
  return (
    <WField
      id="q-cur"
      label="Currency"
      tag="master"
      hint={
        foreign ? (
          info.rate ? (
            <>
              {rateLine(info.current, info.rate, info.base)}
              {info.source === "manual" ? " · set on this quotation" : info.masterRateAt ? ` · from Masters, ${formatDate(info.masterRateAt)}` : " · from Masters"}. Internal, never printed.
            </>
          ) : (
            <span className="text-danger-foreground">No exchange rate set.</span>
          )
        ) : info.choices.length > 1 ? (
          `Base currency. ${info.choices.length - 1} other currenc${info.choices.length === 2 ? "y is" : "ies are"} set up under Masters → Exchange Rates.`
        ) : (
          "Base currency. Add other currencies under Masters → Exchange Rates."
        )
      }
    >
      <div className="flex gap-2">
        <Input id="q-cur" disabled value={info.current} className="w-24" />
        {!readOnly && (info.choices.length > 1 || foreign) ? (
          <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => setOpen(true)}>
            <ArrowLeftRight aria-hidden />Change
          </Button>
        ) : null}
      </div>
      {open ? <CurrencyDialog entityId={entityId} quoteId={quoteId} money={money} onClose={() => setOpen(false)} /> : null}
    </WField>
  );
}

function CurrencyDialog({ entityId, quoteId, money, onClose }: { entityId: number; quoteId: number; money: QuoteMoney; onClose: () => void }) {
  const { info } = money;
  const [currency, setCurrency] = useState(info.current);
  const [rate, setRate] = useState(info.current !== info.base ? (info.rate ?? info.masterRate ?? "") : "");
  const [typed, setTyped] = useState(info.source === "manual");
  const [convert, setConvert] = useState(true);
  const foreign = currency !== info.base;
  const rateOk = !foreign || !typed || normalizeRate(rate) !== null;
  const unchanged = currency === info.current && (!foreign || (typed ? normalizeRate(rate) === info.rate && info.source === "manual" : info.source !== "manual" && info.rate === info.masterRate));

  const save = useMutation({
    mutationFn: async () => {
      await money.flush();
      // One request: the currency, the rate and the converted amounts are saved together or not at all.
      const r = await changeQuoteCurrency(entityId, quoteId, { lockVersion: money.lockVersion(), currency, rate: foreign && typed ? rate : null, convert });
      return r.converted;
    },
    onSuccess: async (changed) => {
      notify.success(`Quotation now in ${currency}`, convert ? `${changed} amount${changed === 1 ? "" : "s"} converted.` : "Amounts were left as they are.");
      onClose();
      await money.refresh();
    },
    onError: (e) => notify.error("Could not change the currency", e instanceof Error ? e.message : undefined),
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Quotation currency"
      description={`The PDF prints amounts in this currency only. Accounts stay in ${info.base}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!rateOk || unchanged || save.isPending} onClick={() => save.mutate()}><Coins aria-hidden />Save</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <WField id="cur-pick" label="Currency">
          <select
            id="cur-pick"
            className={selectClass}
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setTyped(false);
              setRate(e.target.value === info.current ? (info.rate ?? "") : "");
            }}
          >
            {info.choices.map((c) => <option key={c} value={c}>{c}{c === info.base ? " (base)" : ""}</option>)}
          </select>
        </WField>
        {foreign ? (
          <WField
            id="cur-rate"
            label={`Rate: 1 ${currency} = ? ${info.base}`}
            hint={typed ? "Only this quotation uses this rate. Masters stay as they are." : `From Masters → Exchange Rates${currency === info.current && info.masterRate ? ` (${info.masterRate})` : ""}.`}
          >
            {typed ? (
              <Input id="cur-rate" inputMode="decimal" value={rate} aria-invalid={!rateOk || undefined} onChange={(e) => setRate(e.target.value)} />
            ) : (
              <div className="flex items-center gap-2">
                <Input id="cur-rate" disabled value={currency === info.current ? (info.masterRate ?? "") : "Masters rate"} />
                <Button type="button" variant="secondary" size="sm" className="h-9" onClick={() => { setTyped(true); setRate(currency === info.current ? (info.rate ?? info.masterRate ?? "") : ""); }}>
                  <PencilLine aria-hidden />Set for this quotation
                </Button>
              </div>
            )}
          </WField>
        ) : null}
        {typed && foreign ? <button type="button" className="self-start text-label text-link-foreground hover:underline" onClick={() => setTyped(false)}>Use the Masters rate instead</button> : null}
        <label className="flex items-start gap-2 text-table">
          <input type="checkbox" className="mt-1" checked={convert} onChange={(e) => setConvert(e.target.checked)} />
          <span>Convert every amount on this quotation (line rates, group and set prices, extra charges, packing and transport) at the new rate. Lines linked to a product take its own {currency} rate when it has one.</span>
        </label>
      </div>
    </Dialog>
  );
}
