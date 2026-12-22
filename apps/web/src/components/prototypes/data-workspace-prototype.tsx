/**
 * Design Vision Prototype C — Enterprise data workspace concept (dev-preview only, synthetic
 * data: 16 rows, no business API connections). Demonstrates search/filter, column alignment
 * (numeric values right-aligned), status badges, row selection, sort indicator, density toggle,
 * and a detail preview drawer. Row height/cell padding are fixed per density (comfortable: 44px
 * row / py-2.5; compact: 34px row / py-1.5) — defined once below, not ad hoc per row.
 */
import { useState } from "react";
import { Search, ArrowUpDown, X } from "lucide-react";
import { ProtoStatusBadge, type ProtoTone } from "./proto-status-badge";

interface Row {
  id: number;
  company: string;
  status: "New" | "Contacted" | "Quotation" | "Won" | "Lost";
  owner: string;
  value: number;
  followUp: string;
}

const STATUS_TONE: Record<Row["status"], ProtoTone> = {
  New: "info",
  Contacted: "neutral",
  Quotation: "warning",
  Won: "success",
  Lost: "danger",
};

const COMPANIES = [
  "Zayed Manufacturing Group", "Sharjah Steel Works LLC", "Falcon Valve & Fittings",
  "Desert Crane Trading FZE", "Al Reem Plastics Industries", "Gulf Precision Tooling LLC",
  "Emirates Polymer Extrusions", "Northern Fabrication Co.", "Al Maha Industrial Supplies",
  "Horizon Metal Works FZE", "Siraj Engineering Services", "Coastal Pipe & Fittings LLC",
  "Al Dhafra Heavy Industries", "Sapphire Molding Solutions", "Union Extrusion Technologies",
  "Barakah Spare Parts Trading",
];
const STATUSES: Row["status"][] = ["New", "Contacted", "Quotation", "Won", "Lost"];
const ROWS: Row[] = COMPANIES.map((company, i) => ({
  id: i + 1,
  company,
  status: STATUSES[i % STATUSES.length],
  owner: i % 3 === 0 ? "Local Admin" : "Thejas Raj",
  value: 48000 + i * 37250,
  followUp: i % 4 === 0 ? "Today" : i % 4 === 1 ? "Tomorrow" : "—",
}));

export function DataWorkspacePrototype() {
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [previewRow, setPreviewRow] = useState<Row | null>(null);
  const rowPad = density === "comfortable" ? "py-2.5" : "py-1.5";

  function toggleRow(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-elevated">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 rounded-md border border-input bg-background px-2.5 py-1.5 w-64">
          <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <input className="w-full bg-transparent text-table font-table outline-none" placeholder="Search leads…" readOnly />
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <span className="text-label font-label text-muted-foreground">
              {selected.size} selected ·{" "}
              <button type="button" className="text-link-foreground">Bulk action</button>
            </span>
          )}
          <div className="flex rounded-md border border-input overflow-hidden text-label font-label">
            {(["comfortable", "compact"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDensity(d)}
                className={`px-2.5 py-1 transition-colors duration-[var(--motion-duration-hover)] ${
                  density === d ? "bg-accent text-accent-foreground" : "hover:bg-accent/40"
                }`}
              >
                {d === "comfortable" ? "Comfortable" : "Compact"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <table className="w-full text-table font-table">
        <thead className="bg-muted/50 text-label font-label text-muted-foreground">
          <tr>
            <th className="w-10 px-4 py-2"><span className="sr-only">Select</span></th>
            <th className="text-left px-2 py-2 font-label">
              <button type="button" className="flex items-center gap-1">
                Company <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
              </button>
            </th>
            <th className="text-left px-2 py-2 font-label">Status</th>
            <th className="text-left px-2 py-2 font-label">Owner</th>
            <th className="text-right px-2 py-2 font-label">Value (AED)</th>
            <th className="text-left px-2 py-2 font-label">Follow-up</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr
              key={row.id}
              className={`border-t border-border cursor-pointer transition-colors duration-[var(--motion-duration-hover)] hover:bg-accent/30 ${
                selected.has(row.id) ? "bg-accent/20" : ""
              }`}
              onClick={() => setPreviewRow(row)}
            >
              <td className={`px-4 ${rowPad}`} onClick={(e) => e.stopPropagation()}>
                <input
                  type="checkbox"
                  checked={selected.has(row.id)}
                  onChange={() => toggleRow(row.id)}
                  aria-label={`Select ${row.company}`}
                />
              </td>
              <td className={`px-2 ${rowPad}`}>{row.company}</td>
              <td className={`px-2 ${rowPad}`}>
                <ProtoStatusBadge tone={STATUS_TONE[row.status]}>{row.status}</ProtoStatusBadge>
              </td>
              <td className={`px-2 ${rowPad} text-muted-foreground`}>{row.owner}</td>
              <td className={`px-2 ${rowPad} text-right tabular-nums`}>{row.value.toLocaleString()}</td>
              <td className={`px-2 ${rowPad} text-muted-foreground`}>{row.followUp}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-label font-label text-muted-foreground">
        <span>16 of 16 leads</span>
        <div className="flex gap-1">
          <button type="button" className="rounded-md px-2 py-1 hover:bg-accent/40">Previous</button>
          <button type="button" className="rounded-md px-2 py-1 bg-accent text-accent-foreground">1</button>
          <button type="button" className="rounded-md px-2 py-1 hover:bg-accent/40">Next</button>
        </div>
      </div>

      {/* Detail preview drawer */}
      <div
        data-state={previewRow ? "open" : "closed"}
        className="absolute inset-y-0 right-0 w-80 translate-x-full border-l border-border bg-popover shadow-floating transition-transform duration-[var(--motion-duration-drawer)] ease-[var(--motion-ease-decelerate)] data-[state=open]:translate-x-0"
      >
        {previewRow && (
          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between">
              <h3 className="text-card-heading font-card-heading">{previewRow.company}</h3>
              <button type="button" onClick={() => setPreviewRow(null)} aria-label="Close preview">
                <X className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </button>
            </div>
            <ProtoStatusBadge tone={STATUS_TONE[previewRow.status]}>{previewRow.status}</ProtoStatusBadge>
            <dl className="space-y-2 text-table font-table pt-2">
              <div className="flex justify-between"><dt className="text-muted-foreground">Owner</dt><dd>{previewRow.owner}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Value</dt><dd className="tabular-nums">AED {previewRow.value.toLocaleString()}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Follow-up</dt><dd>{previewRow.followUp}</dd></div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
