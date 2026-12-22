/**
 * DB-C03 §8 — automatic legacy boot-migrator execution is RETIRED from ordinary application
 * startup. The historical application enabled `RUN_BOOT_MIGRATORS` by default outside
 * production; the new CRM application must not automatically execute historical migration or
 * schema-conversion functionality at all. This is intentionally NOT merely "default off in one
 * environment file" (the authorization explicitly warns that is not sufficient) — the function
 * below always returns `false`, regardless of `RUN_BOOT_MIGRATORS`, `NODE_ENV`, or any other
 * environment value, so setting `RUN_BOOT_MIGRATORS=true` cannot re-activate legacy migration
 * in this runtime either. `src/index.ts`'s own boot sequence still calls this function (so the
 * retirement lives in one place, not scattered across every call site), but it can never
 * receive `true` from here. The individual `migrate*.ts` files themselves are left in place,
 * unexecuted, as historical reference/recovery source — not deleted, and still directly callable
 * by a deliberate, manual, one-off script if a future authorized migration ever needs one of
 * them again.
 */
export function bootMigratorsEnabled(): boolean {
  return false;
}
