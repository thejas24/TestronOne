/**
 * DB-C03 closure §4 — enforces that ordinary local/verification startup only ever binds to an
 * approved loopback interface. A `HOST` value is accepted only when it exactly matches one of
 * these three forms; nothing else is ever accepted, including `0.0.0.0`, `::`, any other
 * interface address, or a hostname that could resolve to a non-loopback address.
 */
const APPROVED_LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export class StartupHostRejected extends Error {
  constructor(message: string) {
    super(`Startup host check failed (fail-closed): ${message}`);
    this.name = "StartupHostRejected";
  }
}

export function assertApprovedLoopbackHost(rawHost: string | undefined): string {
  const host = (rawHost ?? "127.0.0.1").trim();
  if (!APPROVED_LOOPBACK_HOSTS.has(host)) {
    throw new StartupHostRejected(
      `HOST "${host}" is not an approved loopback interface. Approved values: ` +
        `${[...APPROVED_LOOPBACK_HOSTS].join(", ")}. Production listener configuration is out of scope here.`,
    );
  }
  return host;
}
