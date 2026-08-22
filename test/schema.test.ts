import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

import { Ajv2020 } from "ajv/dist/2020.js";

const digest = "sha256:" + "a".repeat(64);

async function validator() {
  const schema = JSON.parse(
    await readFile(
      resolve("schemas/vcp-protocol.schema.json"),
      "utf8",
    ),
  ) as object;
  return new Ajv2020({ allErrors: true, strict: true }).compile(schema);
}

function artifacts() {
  const tokenAccounting = {
    hardBudget: 100,
    inputTokens: 200,
    outputTokens: 50,
    executionTokens: 5,
  };
  const envelope = {
    protocolVersion: "1.0",
    transactionId: "tx-1",
    snapshotHash: digest,
    policyHash: digest,
    combinationHash: digest,
    stable: [],
    working: [],
    unresolvedConflictIds: [],
    artifactRefs: [],
    tokenAccounting,
    manifestDigest: digest,
    safetyCaseDigest: digest,
    criticalExtensions: [],
  };
  const manifest = {
    protocolVersion: "1.0",
    transactionId: "tx-1",
    snapshotHash: digest,
    policyHash: digest,
    combinationHash: digest,
    inputDigest: digest,
    candidateSetDigest: digest,
    transformations: [
      {
        componentId: "component-1",
        candidateId: "candidate-1",
        operatorId: "vcp.raw.identity",
        riskLevel: "RAW",
        sourceUnitIds: ["unit-1"],
        outputUnitIds: ["unit-1"],
      },
    ],
    selectedUnitIds: ["unit-1"],
    tokenAccounting,
    downgradeTrace: [],
    envelopeDigest: digest,
    safetyCaseDigest: digest,
  };
  const safetyCase = {
    protocolVersion: "1.0",
    transactionId: "tx-1",
    obligations: [
      {
        obligationId: "budget",
        kind: "BUDGET",
        mandatory: true,
        subjectIds: [],
      },
    ],
    verdicts: [
      {
        obligationId: "budget",
        kind: "BUDGET",
        status: "Pass",
        reason: "Projection fits the hard budget.",
        proofRefs: [digest],
      },
    ],
    operatorAttestations: [
      {
        operatorId: "vcp.raw.identity",
        operatorVersion: "1.0.0",
        inputDigest: digest,
        outputDigest: digest,
        riskLevel: "RAW",
        proofRefs: [digest],
      },
    ],
    downgradeTrace: [],
    unresolvedConflictIds: [],
    finalVerdict: "commit_allowed",
    envelopeDigest: digest,
    manifestDigest: digest,
  };
  return { envelope, manifest, safetyCase };
}

test("protocol Schema accepts complete envelope, manifest, and safety case fixtures", async () => {
  const validate = await validator();
  const { envelope, manifest, safetyCase } = artifacts();

  for (const artifact of [envelope, manifest, safetyCase]) {
    assert.equal(validate(artifact), true, JSON.stringify(validate.errors));
  }
});

test("protocol Schema distinguishes committed and rejected safety-case digests", async () => {
  const validate = await validator();
  const { safetyCase } = artifacts();
  const rejected = {
    ...safetyCase,
    finalVerdict: "reject",
    envelopeDigest: "",
    manifestDigest: "",
  };

  assert.equal(validate(rejected), true, JSON.stringify(validate.errors));
  assert.equal(
    validate({ ...safetyCase, envelopeDigest: "", manifestDigest: "" }),
    false,
  );
});

test("protocol Schema fails closed for unknown nested security fields", async () => {
  const validate = await validator();
  const { manifest, safetyCase } = artifacts();
  const invalidTransformation = {
    ...manifest,
    transformations: [
      { ...manifest.transformations[0], skipProvenance: true },
    ],
  };
  const invalidVerdict = {
    ...safetyCase,
    verdicts: [{ ...safetyCase.verdicts[0], modelOverride: "Pass" }],
  };
  const invalidAttestation = {
    ...safetyCase,
    operatorAttestations: [
      { ...safetyCase.operatorAttestations[0], certified: true },
    ],
  };

  assert.equal(validate(invalidTransformation), false);
  assert.equal(validate(invalidVerdict), false);
  assert.equal(validate(invalidAttestation), false);
});
