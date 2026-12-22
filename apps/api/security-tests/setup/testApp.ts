import { createServer, type Server } from "node:http";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { TEST_PASSWORD } from "../fixtures/personas.js";

/**
 * Builds the app and binds it to an explicit 127.0.0.1 ephemeral port, then hands the
 * already-listening server to supertest. Passing the bare Express app to supertest instead
 * would make supertest call `server.listen(0)` with no host argument itself, which binds to
 * all interfaces (`::`) for the life of each request — a real, if brief, loopback-only gap.
 * Binding explicitly here closes that gap. Call `closeTestServer` once done with it.
 */
export async function buildTestApp(environmentId?: string): Promise<Server> {
  const app = createApp({
    webOrigin: "http://127.0.0.1:5173",
    sessionSecret: "security-test-only-session-secret",
    environmentId: environmentId ?? process.env.STARTUP_ENVIRONMENT_ID?.trim() ?? "TEST-UNSPECIFIED",
  });
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  return server;
}

export function closeTestServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

/** Extracts the testron.csrf cookie value from a response's Set-Cookie headers, if present. */
function csrfFromSetCookie(res: request.Response): string | null {
  const raw = res.headers["set-cookie"];
  const list: string[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const entry of list) {
    const match = /^testron\.csrf=([^;]+)/.exec(entry);
    if (match) {
      return decodeURIComponent(match[1]);
    }
  }
  return null;
}

/**
 * Logs a persona in on a fresh supertest agent (its own cookie jar = its own session,
 * mirroring one browser tab). Never logs the password, cookie or CSRF token values.
 */
export async function loginAs(app: Server, email: string): Promise<request.Agent> {
  const agent = request.agent(app);
  const meRes = await agent.get("/api/auth/me"); // seeds the testron.csrf cookie on the agent's jar
  const csrfToken = csrfFromSetCookie(meRes) ?? "";
  const res = await agent
    .post("/api/auth/login")
    .set("X-CSRF-Token", csrfToken)
    .send({ email, password: TEST_PASSWORD });
  if (res.status !== 200) {
    throw new Error(`loginAs(${email}) failed with status ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return agent;
}

/** Fetches a fresh CSRF token for an already-authenticated agent by hitting a cheap GET route. */
export async function refreshCsrfToken(agent: request.Agent): Promise<string> {
  const res = await agent.get("/api/auth/me");
  return csrfFromSetCookie(res) ?? "";
}
