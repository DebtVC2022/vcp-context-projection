import assert from "node:assert/strict";
import test from "node:test";

import { runCodingAgentBenchmark } from "../benchmarks/coding-agent.js";

test("benchmark counts verification overhead without claiming quality", async () => {
  const report = await runCodingAgentBenchmark();

  assert.equal(report.scope, "mechanical_only");
  assert.equal(report.qualityStatus, "not_evaluated");
  assert.equal(
    report.accountingBasis.projectedResult,
    "canonical_context_envelope",
  );
  assert.equal(report.directivePreserved, true);
  assert.equal(report.repositoryRulePreserved, true);
  assert.equal(report.unresolvedConflictPreserved, true);
  assert.equal(report.artifactRecovered, true);
  assert.equal(report.bindingsVerified, true);
  assert.equal(report.finalVerdict, "commit_allowed");
  assert.ok(report.cost.verificationTokens > 0);
  for (const value of Object.values(report.cost)) {
    assert.equal(Number.isInteger(value) && value >= 0, true);
  }
  assert.equal(
    report.measurement.totalProjectedCostTokens,
    report.cost.projectedResultTokens +
      report.cost.compressionExecutionTokens +
      report.cost.retrievalTokens +
      report.cost.restorationTokens +
      report.cost.verificationTokens,
  );
});
