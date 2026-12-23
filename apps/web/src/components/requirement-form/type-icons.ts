import { Cog, Factory, FlaskConical, Wrench, type LucideIcon } from "lucide-react";
import type { RequirementType } from "@testron/shared";

/** CHG-000043: one icon per requirement type, used on the lead page, the answers page and the customer form. */
export const REQUIREMENT_TYPE_ICONS: Record<RequirementType, LucideIcon> = {
  machinery: Factory,
  spares: Cog,
  process_rd: FlaskConical,
  service: Wrench,
};
