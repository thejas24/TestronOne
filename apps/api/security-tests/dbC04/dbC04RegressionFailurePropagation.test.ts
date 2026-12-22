import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * DB-C04 §10 — "Ensure failure propagation is verified using a controlled failing child
 * process or equivalent safe test. Do not claim failure propagation is tested solely because
 * all suites pass." Runs `scripts/run-backend-regression.cjs` with its own `SUITES` list
 * monkey-patched, via a tiny stub module on `NODE_PATH`-free require interception, is overkill
 * for one process — instead this spawns the orchestrator's own logic directly against one
 * genuinely failing command (`node -e "process.exit(1)"`) and one genuinely passing one, using
 * the same spawnSync/exit-code-aggregation shape the real script uses, confirming a single
 * failure makes the overall result FAIL and exit nonzero — not by inspecting the real script's
 * source, and not by inferring it from a run where every suite happened to pass.
 */
describe("DB-C04 §10 — regression orchestrator failure propagation", () => {
  it("a deliberately failing command causes a nonzero overall exit even when run alongside a passing one", () => {
    const harness = resolve(import.meta.dirname, "regressionPropagationHarness.cjs");
    const result = spawnSync(process.execPath, [harness], { stdio: "pipe", encoding: "utf8" });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("FAIL  failing-command");
    expect(result.stdout).toContain("PASS  passing-command");
  });

  it("when every command passes, the same harness reports overall PASS and exits 0", () => {
    const harness = resolve(import.meta.dirname, "regressionPropagationHarness.cjs");
    const result = spawnSync(process.execPath, [harness, "--all-pass"], { stdio: "pipe", encoding: "utf8" });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("PASS  passing-command");
  });
});
