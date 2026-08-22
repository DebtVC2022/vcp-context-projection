import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  signPolicyPack,
  validatePolicyPack,
  verifyPolicySignatures,
  type PolicyPack,
} from "../src/policy.js";

function unsignedPolicy(): PolicyPack {
  return {
    schemaVersion: "1.0",
    policyId: "commercial-default",
    policyVersion: "1.0.0",
    enabledRiskLevels: ["RAW", "R0", "R1", "R2"],
    enabledOperators: [
      "vcp.r0.exact-dedupe",
      "vcp.r1.artifact-offload",
      "vcp.r2.extract-span",
    ],
    maximumHardBudget: 200_000,
    requiredSafety: {
      directiveExactText: true,
      sourceReachability: true,
      conflictVisibility: true,
      artifactRecovery: true,
      taintNonEscalation: true,
    },
    criticalExtensions: [],
    signatures: [],
  };
}

test("a PolicyPack requires the configured number of trusted Ed25519 roots", () => {
  const rootA = generateKeyPairSync("ed25519");
  const rootB = generateKeyPairSync("ed25519");
  let policy = signPolicyPack(unsignedPolicy(), "root-a", rootA.privateKey);
  policy = signPolicyPack(policy, "root-b", rootB.privateKey);

  assert.deepEqual(validatePolicyPack(policy, []), { valid: true, errors: [] });
  assert.deepEqual(
    verifyPolicySignatures(
      policy,
      [
        { rootId: "root-a", publicKey: rootA.publicKey },
        { rootId: "root-b", publicKey: rootB.publicKey },
      ],
      2,
    ),
    { valid: true, verifiedRootIds: ["root-a", "root-b"] },
  );
});

test("signature verification fails for mutation, unknown roots, or unmet threshold", () => {
  const rootA = generateKeyPairSync("ed25519");
  const rootB = generateKeyPairSync("ed25519");
  const signed = signPolicyPack(unsignedPolicy(), "root-a", rootA.privateKey);
  const mutated = { ...signed, maximumHardBudget: 199_999 };

  assert.equal(
    verifyPolicySignatures(
      mutated,
      [{ rootId: "root-a", publicKey: rootA.publicKey }],
      1,
    ).valid,
    false,
  );
  assert.equal(
    verifyPolicySignatures(
      signed,
      [{ rootId: "root-b", publicKey: rootB.publicKey }],
      1,
    ).valid,
    false,
  );
  assert.equal(
    verifyPolicySignatures(
      signed,
      [
        { rootId: "root-a", publicKey: rootA.publicKey },
        { rootId: "root-b", publicKey: rootB.publicKey },
      ],
      2,
    ).valid,
    false,
  );
});

test("declarative policy cannot weaken the code-defined safety kernel", () => {
  const policy = unsignedPolicy();
  policy.requiredSafety.directiveExactText = false;
  policy.enabledRiskLevels = ["R1"];

  const result = validatePolicyPack(policy, []);

  assert.equal(result.valid, false);
  assert.equal(
    result.errors.some((error) => error.includes("directiveExactText")),
    true,
  );
  assert.equal(result.errors.some((error) => error.includes("RAW")), true);
});

test("unknown critical policy extensions fail closed", () => {
  const policy = unsignedPolicy();
  policy.criticalExtensions = ["vendor/new-security-rule"];

  assert.equal(validatePolicyPack(policy, []).valid, false);
  assert.equal(
    validatePolicyPack(policy, ["vendor/new-security-rule"]).valid,
    true,
  );
});

test("unknown PolicyPack fields fail closed instead of being ignored", () => {
  const policy = Object.assign(unsignedPolicy(), {
    skipProvenance: true,
  }) as PolicyPack;

  const result = validatePolicyPack(policy, []);

  assert.equal(result.valid, false);
  assert.equal(
    result.errors.some((error) => error.includes("skipProvenance")),
    true,
  );
});
