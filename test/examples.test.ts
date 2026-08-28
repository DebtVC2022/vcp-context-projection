import assert from "node:assert/strict";
import test from "node:test";

import { runQuickstart } from "../examples/quickstart.js";

test("quickstart preserves the directive and recovers the build log", async () => {
  const report = await runQuickstart();

  assert.equal(report.status, "committed");
  assert.equal(report.directivePreserved, true);
  assert.equal(report.artifactRecovered, true);
  assert.equal(report.bindingsVerified, true);
  assert.equal(report.artifactCount, 1);
  assert.ok(report.outputTokens < report.inputTokens);
  assert.equal(report.scope, "non_production_demo");
});
