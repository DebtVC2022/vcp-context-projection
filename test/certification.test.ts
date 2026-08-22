import assert from "node:assert/strict";
import test from "node:test";

import {
  combinationHash,
  evaluateEfficiency,
  evaluateQuality,
  netTokenSavings,
  publishEfficiencyLevel,
} from "../src/certification.js";

const combination = {
  sdkVersion: "0.1.0",
  hostVersion: "host-1.0.0",
  policyHash: "sha256:policy",
  operatorVersions: ["r0@1.0.0", "r1@1.0.0"],
  modelProfiles: ["planner:model-a@2026-08", "validator:model-b@2026-08"],
  adapterVersions: ["artifact:memory@1", "state:sqlite@1"],
};

test("certification scope changes when any complete-combination binding drifts", () => {
  const baseline = combinationHash(combination);

  assert.notEqual(
    combinationHash({ ...combination, sdkVersion: "0.1.1" }),
    baseline,
  );
  assert.notEqual(
    combinationHash({
      ...combination,
      modelProfiles: ["planner:model-c@2026-08"],
    }),
    baseline,
  );
  assert.equal(
    combinationHash({
      ...combination,
      operatorVersions: [...combination.operatorVersions].reverse(),
    }),
    baseline,
  );
});

test("quality certification rejects critical violations and replay drift", () => {
  const critical = evaluateQuality([
    {
      taskId: "task-1",
      baselineSuccess: true,
      projectedSuccess: true,
      deterministicReplay: true,
      criticalViolation: true,
    },
  ]);
  const drift = evaluateQuality([
    {
      taskId: "task-1",
      baselineSuccess: true,
      projectedSuccess: true,
      deterministicReplay: false,
      criticalViolation: false,
    },
  ]);

  assert.equal(critical.status, "rejected");
  assert.equal(drift.status, "rejected");
});

test("paired non-inferiority is conservative and inconclusive is never certified", () => {
  const small = Array.from({ length: 20 }, (_, index) => ({
    taskId: "small-" + index,
    baselineSuccess: true,
    projectedSuccess: true,
    deterministicReplay: true,
    criticalViolation: false,
  }));
  const large = Array.from({ length: 20_000 }, (_, index) => ({
    taskId: "large-" + index,
    baselineSuccess: true,
    projectedSuccess: true,
    deterministicReplay: true,
    criticalViolation: false,
  }));

  const inconclusive = evaluateQuality(small, {
    confidenceDelta: 0.05,
    nonInferiorityMargin: 0.02,
  });
  const certified = evaluateQuality(large, {
    confidenceDelta: 0.05,
    nonInferiorityMargin: 0.02,
  });

  assert.equal(inconclusive.status, "inconclusive");
  assert.equal(inconclusive.certified, false);
  assert.equal(certified.status, "certified");
  assert.equal(certified.certified, true);
  assert.equal(certified.pairedDifference, 0);
  assert.equal(certified.lowerBound >= -0.02, true);
});

test("net savings counts every compression overhead and efficiency stays separate", () => {
  const measurement = netTokenSavings({
    baselineResultTokens: 1_000,
    projectedResultTokens: 500,
    compressionExecutionTokens: 80,
    retrievalTokens: 30,
    restorationTokens: 20,
    verificationTokens: 10,
  });

  assert.deepEqual(measurement, {
    baselineResultTokens: 1_000,
    totalProjectedCostTokens: 640,
    netSavedTokens: 360,
    netSavingsRatio: 0.36,
  });
  assert.deepEqual(evaluateEfficiency([measurement], 0.3), {
    level: "target_met",
    medianNetSavingsRatio: 0.36,
    target: 0.3,
  });
});

test("efficiency level cannot be published without a certified quality gate", () => {
  const quality = evaluateQuality([
    {
      taskId: "task-1",
      baselineSuccess: true,
      projectedSuccess: true,
      deterministicReplay: true,
      criticalViolation: false,
    },
  ]);
  const measurement = netTokenSavings({
    baselineResultTokens: 1_000,
    projectedResultTokens: 100,
    compressionExecutionTokens: 10,
    retrievalTokens: 0,
    restorationTokens: 0,
    verificationTokens: 0,
  });

  assert.deepEqual(publishEfficiencyLevel(quality, [measurement], 0.3), {
    status: "withheld",
    reason: "Quality certificate is not valid for publication.",
  });
});
