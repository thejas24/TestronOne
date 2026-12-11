import "@testing-library/jest-dom/vitest";

// jsdom has no window.matchMedia implementation at all. Polyfilled as "never matches" (always
// reports the media query false, with a working add/removeEventListener pair for components
// that subscribe to changes, e.g. testron-extruder.tsx's prefers-reduced-motion listener) —
// this only lets that code run under test without throwing; it does not simulate an actual
// reduced-motion *browser* preference (this session's browser-automation toolkit has no such
// emulation control either — see FE_DS_2B_CARRY_FORWARD_FINDINGS.md and known-limitations).
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;
}

// jsdom does not implement <dialog>'s imperative API (used by src/components/ui/dialog.tsx).
// Polyfilled here, once, rather than worked around in every test that renders a Dialog.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
  // Real browsers fire "cancel" then "close" on Escape for an open modal dialog — jsdom does
  // neither, so correction 06's "Escape closes without logging out" behavior was untestable
  // without this.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const dialog = document.querySelector("dialog[open]") as HTMLDialogElement | null;
    if (!dialog) return;
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    dialog.close();
  });
}
