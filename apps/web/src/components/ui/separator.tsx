/**
 * FE-DS.2B: new shared component — official Radix `Separator` primitive (`decorative` by
 * default, so it's excluded from the accessibility tree unless given a real semantic meaning).
 * Not yet consumed by an existing page (no prior hand-rolled separator existed to migrate);
 * added so future components have a token-correct one to reach for instead of a one-off
 * `border-t`.
 */
import * as SeparatorPrimitive from "@radix-ui/react-separator";
import { cn } from "@/lib/cn";

export function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: React.ComponentProps<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      decorative={decorative}
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className,
      )}
      {...props}
    />
  );
}
