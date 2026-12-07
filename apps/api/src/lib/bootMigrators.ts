export function bootMigratorsEnabled(): boolean {
  const flag = process.env.RUN_BOOT_MIGRATORS?.trim().toLowerCase();
  if (flag === "false" || flag === "0" || flag === "no") {
    return false;
  }
  if (flag === "true" || flag === "1" || flag === "yes") {
    return true;
  }
  return process.env.NODE_ENV !== "production";
}
