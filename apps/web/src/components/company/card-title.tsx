import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CardHeading } from "@/components/ui/card";

/** SPEC-0017-ADD-006: card heading with a 16 px icon in a tinted square, and an optional action on the right. */
export function CardTitle({ icon: Icon, children, action, id }: { icon: LucideIcon; children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-2">
      <CardHeading id={id} className="flex items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="size-4" aria-hidden /></span>
        {children}
      </CardHeading>
      {action}
    </div>
  );
}
