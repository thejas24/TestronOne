/** Shared logo + title block for the login and password-related pages (correction 02). */
export function BrandHeader() {
  return (
    <div className="flex flex-col items-center gap-2">
      {/* 57.6px tall: correction 04 increased from 48px (20% increase) */}
      <img src="/testron-logo.svg" alt="Testron" className="h-[57.6px] w-auto" />
      <h1 className="text-base font-semibold text-neutral-800">Testron ONE</h1>
    </div>
  );
}
