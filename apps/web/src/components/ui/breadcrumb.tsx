/**
 * FE-DS.2B: shadcn's own Breadcrumb has no Radix dependency (it's plain composed HTML/ARIA), so
 * this migration is a token restyle only (semantic `muted-foreground`/`link-foreground`/
 * `foreground`, was `neutral-600`/`testron-blue-600`/`neutral-800`) — API (`items`) unchanged.
 */
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type BreadcrumbItem = { label: string; to?: string };

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 truncate text-table font-table text-muted-foreground">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        // Tablet fix (CHG-000058): below 1280 px a record's own name is left to the page heading,
        // so the trail is not cut off beside the entity switcher.
        const hideOnTablet = isLast && items.length > 2;
        return (
          <span key={`${item.label}-${index}`} className={cn("flex items-center gap-1", hideOnTablet && "hidden xl:flex")}>
            {index > 0 ? <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground/60" /> : null}
            {item.to && !isLast ? (
              <Link to={item.to} className="transition-colors duration-[var(--motion-duration-hover)] hover:text-link-foreground hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current={isLast ? "page" : undefined} className={cn(isLast && "font-medium text-foreground")}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
