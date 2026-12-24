import { Cog, Gauge, Package, Wrench, type LucideIcon } from "lucide-react";
import type { QuotePartType } from "@testron/shared/quotation";
import type { QuoteRevisionStatus } from "@/api/quotes";
import type { StatusTone } from "@/components/ui/status-badge";

/** SPEC-0005-ADD-002: labels and icons shared by the quotation screens. */
export const QUOTE_STATUS: Record<QuoteRevisionStatus, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "info" },
  awaiting_approval: { label: "Awaiting Approval", tone: "warning" },
  issued: { label: "Issued", tone: "success" },
  superseded: { label: "Superseded", tone: "neutral" },
  discarded: { label: "Discarded", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const PART_ICONS: Record<QuotePartType, LucideIcon> = { machine: Cog, spares: Package, service: Wrench, rnd: Gauge };
