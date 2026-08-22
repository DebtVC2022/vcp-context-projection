import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  combinationHash,
  evaluateEfficiency,
  evaluateQuality,
  issueCombinationCertificate,
  netTokenSavings,
  publishEfficiencyLevel,
  signCombinationCertificate,
  verifyCombinationCertificate,
} from "../src/certification.js";

const combination = {
  sdkVersion: "0.1.0",
  hostVersion: "host-1.0.0",
  policyHash: "sha256:policy",
  operatorVersions: ["r0@1.0.0", "r1@1.0.0"],
  modelProfiles: ["planner:model-a@2026-08", "validator:model-b@2026-08"],
  adapterVersions: ["artifact:memory@1", "state:sqlite@1"],
  tokenizerVersions: ["model-a-tokenizer@2026-08"],
  toolProtocolVersions: ["host-tools@1.0.0"],
  extensionHandlerVersions: [],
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
      tokenizerVersions: ["model-a-tokenizer@2026-09"],
    }),
    baseline,
  );
  assert.notEqual(
    combinationHash({
      ...combination,
      extensionHandlerVersions: ["vendor/security-rule@1.0.0"],
    }),
    baseline,
  );
  assert.notEqual(
    combinationHash({
      ...combination,
      toolProtocolVersions: ["host-tools@1.1.0"],
    }),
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

test("certification rejects incomplete or duplicate combination bindings", () => {
  const requiredSets = [
    "operatorVersions",
    "modelProfiles",
    "adapterVersions",
    "tokenizerVersions",
    "toolProtocolVersions",
  ] as const;

  for (const field of requiredSets) {
    assert.throws(
      () => combinationHash({ ...combination, [field]: [] }),
      { name: "CertificationError", code: "INVALID_COMBINATION" },
    );
  }
  assert.throws(
    () =>
      combinationHash({
        ...combination,
        modelProfiles: [
          combination.modelProfiles[0]!,
          combination.modelProfiles[0]!,
        ],
      }),
    { name: "CertificationError", code: "INVALID_COMBINATION" },
  );
  assert.throws(
    () => combinationHash({} as typeof combination),
    { name: "CertificationError", code: "INVALID_COMBINATION" },
  );
  assert.throws(
    () =>
      combinationHash(
        Object.assign({}, combination, {
          skipTokenizerBinding: true,
        }),
      ),
    { name: "CertificationError", code: "INVALID_COMBINATION" },
  );
});

test("a signed combination certificate is deployment-bound and counts distinct roots", () => {
  const rootA = generateKeyPairSync("ed25519");
  const rootB = generateKeyPairSync("ed25519");
  const quality = {
    status: "certified" as const,
    certified: true,
    sampleCount: 20_000,
    pairedDifference: 0,
    lowerBound: -0.017,
    confidenceDelta: 0.05,
    nonInferiorityMargin: 0.02,
    reason: "Conservative paired lower bound satisfies non-inferiority.",
  };
  let certificate = issueCombinationCertificate({
    certificateId: "certificate-1",
    deploymentId: "deployment-a",
    combination,
    quality,
    qualityEvidenceDigest: "sha256:quality-evidence",
  });
  certificate = signCombinationCertificate(
    certificate,
    "root-a",
    rootA.privateKey,
  );
  certificate = signCombinationCertificate(
    certificate,
    "root-b",
    rootB.privateKey,
  );

  assert.deepEqual(
    verifyCombinationCertificate(
      certificate,
      [
        { rootId: "root-a", publicKey: rootA.publicKey },
        { rootId: "root-b", publicKey: rootB.publicKey },
      ],
      2,
      {
        deploymentId: "deployment-a",
        combinationHash: combinationHash(combination),
      },
    ),
    { valid: true, verifiedRootIds: ["root-a", "root-b"] },
  );
  assert.equal(
    verifyCombinationCertificate(
      certificate,
      [
        { rootId: "root-a", publicKey: rootA.publicKey },
        { rootId: "root-b", publicKey: rootB.publicKey },
      ],
      2,
      {
        deploymentId: "deployment-b",
        combinationHash: combinationHash(combination),
      },
    ).valid,
    false,
  );

  const [signature] = certificate.signatures;
  assert.ok(signature);
  assert.equal(
    verifyCombinationCertificate(
      { ...certificate, signatures: [signature, signature] },
      [{ rootId: "root-a", publicKey: rootA.publicKey }],
      2,
      {
        deploymentId: "deployment-a",
        combinationHash: combinationHash(combination),
      },
    ).valid,
    false,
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
