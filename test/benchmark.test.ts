import assert from "node:assert/strict";
import test from "node:test";

import { runCodingAgentBenchmark } from "../benchmarks/coding-agent.js";

test("benchmark counts verification overhead without claiming quality", async () => {
  const report = await runCodingAgentBenchmark();

  assert.equal(report.scope, "mechanical_only");
  assert.equal(report.qualityStatus, "not_evaluated");
  assert.equal(report.directivePreserved, true);
  assert.equal(report.artifactRecovered, true);
  assert.ok(report.cost.verificationTokens > 0);
  assert.equal(
    report.measurement.totalProjectedCostTokens,
    report.cost.projectedResultTokens +
      report.cost.compressionExecutionTokens +
      report.cost.retrievalTokens +
      report.cost.restorationTokens +
      report.cost.verificationTokens,
  );
});
