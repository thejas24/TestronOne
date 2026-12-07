export type LogLevel = "info" | "warn" | "error";

export type LogContext = Record<string, unknown>;

export function log(level: LogLevel, message: string, context?: LogContext) {
  const entry = {
    time: new Date().toISOString(),
    level,
    message,
    ...context,
  };
  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
    return;
  }
  if (level === "warn") {
    console.warn(line);
    return;
  }
  console.log(line);
}
