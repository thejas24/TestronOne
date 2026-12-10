import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Built on the native <dialog> element rather than a hand-rolled focus trap, or a new
 * dependency — it already provides modal semantics, Escape-to-close and focus trapping for
 * free in every browser this project targets.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open && !node.open) {
      node.showModal();
    } else if (!open && node.open) {
      node.close();
    }
  }, [open]);

  // showModal() already blocks interaction with the rest of the page, but not background
  // scroll — lock it explicitly while open, every reusable confirmation dialog gets this.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby="dialog-title"
      className={cn(
        // `fixed inset-0 m-auto` is the actual centering mechanism — it reproduces the
        // browser's own `dialog:modal` centering (position:fixed + inset:0 + margin:auto),
        // which Tailwind's Preflight breaks by resetting every element's margin to 0
        // (root cause of correction 06's top-left positioning defect). Being `fixed` and
        // viewport-relative, not parent-relative, this is already independent of the
        // sidebar/header and unaffected by the sidebar's expanded/collapsed width.
        // `w-[calc(100%-2rem)]` (not a margin) gives small viewports a 1rem gutter on each
        // side without disturbing the margin:auto centering trick itself.
        "fixed inset-0 m-auto h-fit max-h-[85vh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-0 p-5",
        // A literal black scrim, not the invertible `neutral-950` token: that token flips to
        // near-white in dark mode (see styles/index.css's `.dark` block), which turned the
        // backdrop into a translucent light-grey wash instead of a dimming overlay — the
        // "excessively grey in dark mode" defect.
        "backdrop:bg-black/50",
        className,
      )}
    >
      <h2 id="dialog-title" className="text-sm font-semibold text-neutral-800">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </dialog>
  );
}
