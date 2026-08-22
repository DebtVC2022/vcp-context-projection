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
      "vcp.raw.identity",
      "vcp.r0.exact-dedupe",
      "vcp.r1.artifact-offload",
      "vcp.r2.extract-span",
    ],
    enabledOperatorVersions: [
      "vcp.raw.identity@1.0.0",
      "vcp.r0.exact-dedupe@1.0.0",
      "vcp.r1.artifact-offload@1.0.0",
      "vcp.r2.extract-span@1.0.0",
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
    criticalExtensionHandlerVersions: [],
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

test("one root cannot satisfy a multi-root threshold by repeating its signature", () => {
  const rootA = generateKeyPairSync("ed25519");
  const signed = signPolicyPack(unsignedPolicy(), "root-a", rootA.privateKey);
  const [signature] = signed.signatures;
  assert.ok(signature);
  const duplicated = {
    ...signed,
    signatures: [signature, signature],
  };

  const result = verifyPolicySignatures(
    duplicated,
    [{ rootId: "root-a", publicKey: rootA.publicKey }],
    2,
  );

  assert.equal(result.valid, false);
  assert.deepEqual(result.verifiedRootIds, ["root-a"]);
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

test("every enabled operator requires an explicit semantic version binding", () => {
  const policy = unsignedPolicy();
  policy.enabledOperatorVersions = policy.enabledOperatorVersions.filter(
    (binding) => !binding.startsWith("vcp.r2.extract-span@"),
  );

  const result = validatePolicyPack(policy, []);

  assert.equal(result.valid, false);
  assert.equal(
    result.errors.some((error) => error.includes("vcp.r2.extract-span")),
    true,
  );
});

test("unknown critical policy extensions fail closed", () => {
  const policy = unsignedPolicy();
  policy.criticalExtensions = ["vendor/new-security-rule"];
  policy.criticalExtensionHandlerVersions = [
    "vendor/new-security-rule@1.2.3",
  ];

  assert.equal(validatePolicyPack(policy, []).valid, false);
  assert.equal(
    validatePolicyPack(policy, ["vendor/new-security-rule"]).valid,
    true,
  );
});

test("critical extension capability is explicitly version-bound", () => {
  const policy = unsignedPolicy();
  policy.criticalExtensions = ["vendor/new-security-rule"];

  const missing = validatePolicyPack(policy, ["vendor/new-security-rule"]);
  assert.equal(missing.valid, false);
  assert.equal(
    missing.errors.some((error) => error.includes("no explicit handler")),
    true,
  );

  policy.criticalExtensionHandlerVersions = [
    "vendor/new-security-rule@not-semver",
  ];
  assert.equal(
    validatePolicyPack(policy, ["vendor/new-security-rule"]).valid,
    false,
  );
});

test("malformed PolicyPack inputs fail closed without throwing", () => {
  for (const input of [null, {}, { requiredSafety: {}, signatures: [] }]) {
    assert.doesNotThrow(() => validatePolicyPack(input, []));
    assert.equal(validatePolicyPack(input, []).valid, false);
  }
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
