import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * CHG-000043: tailwind-merge must know the app's own type scale (styles/index.css --text-* and
 * --font-weight-*). Without it, a size such as `text-button` was taken for a text colour and
 * dropped whenever a colour like `text-primary-foreground` followed, so primary and secondary
 * buttons rendered at the browser default size instead of the 13.5 px button size.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["body", "button", "card-heading", "kpi", "label", "nav", "page-heading", "section-heading", "supporting", "table"],
      "font-weight": ["body", "button", "card-heading", "heading", "label", "nav", "section", "supporting", "table"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
