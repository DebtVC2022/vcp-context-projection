import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  AuthorizationError,
  authorizeProjection,
  authorizationClaims,
} from "../src/authorization.js";
import {
  issueCombinationCertificate,
  signCombinationCertificate,
  type CertificationCombination,
  type QualityEvaluation,
} from "../src/certification.js";
import {
  policyHash,
  signPolicyPack,
  type PolicyPack,
} from "../src/policy.js";

const quality: QualityEvaluation = {
  status: "certified",
  certified: true,
  sampleCount: 20_000,
  pairedDifference: 0,
  lowerBound: -0.017,
  confidenceDelta: 0.05,
  nonInferiorityMargin: 0.02,
  reason: "Conservative paired lower bound satisfies non-inferiority.",
};

function createInputs(options: {
  criticalExtensions?: string[];
  policyExtensionHandlerVersions?: string[];
  combinationExtensionHandlerVersions?: string[];
} = {}) {
  const policyRoot = generateKeyPairSync("ed25519");
  const certificateRoot = generateKeyPairSync("ed25519");
  const unsignedPolicy: PolicyPack = {
    schemaVersion: "1.0",
    policyId: "test-policy",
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
    criticalExtensions: options.criticalExtensions ?? [],
    criticalExtensionHandlerVersions:
      options.policyExtensionHandlerVersions ?? [],
    signatures: [],
  };
  const policy = signPolicyPack(
    unsignedPolicy,
    "policy-root",
    policyRoot.privateKey,
  );
  const combination: CertificationCombination = {
    sdkVersion: "0.1.0",
    hostVersion: "test-host@1.0.0",
    policyHash: policyHash(policy),
    operatorVersions: [...policy.enabledOperatorVersions],
    modelProfiles: ["planner:test-model@1"],
    adapterVersions: ["artifact:memory@1", "state:memory@1"],
    tokenizerVersions: ["test-tokenizer@1"],
    toolProtocolVersions: ["test-tools@1"],
    extensionHandlerVersions:
      options.combinationExtensionHandlerVersions ??
      options.policyExtensionHandlerVersions ??
      [],
  };
  let certificate = issueCombinationCertificate({
    certificateId: "test-certificate",
    deploymentId: "test-deployment",
    combination,
    quality,
    qualityEvidenceDigest: "sha256:test-quality-evidence",
  });
  certificate = signCombinationCertificate(
    certificate,
    "certificate-root",
    certificateRoot.privateKey,
  );
  return {
    policy,
    combination,
    certificate,
    policyRoot,
    certificateRoot,
  };
}

function authorizeCreatedInput(
  input: ReturnType<typeof createInputs>,
  knownCriticalExtensions: string[],
) {
  return authorizeProjection({
    deploymentId: "test-deployment",
    policy: input.policy,
    knownCriticalExtensions,
    policyTrustRoots: [
      { rootId: "policy-root", publicKey: input.policyRoot.publicKey },
    ],
    policySignatureThreshold: 1,
    combination: input.combination,
    certificate: input.certificate,
    certificateTrustRoots: [
      {
        rootId: "certificate-root",
        publicKey: input.certificateRoot.publicKey,
      },
    ],
    certificateSignatureThreshold: 1,
  });
}

test("projection authorization verifies policy and deployment certificate roots", () => {
  const input = createInputs();
  const authorization = authorizeProjection({
    deploymentId: "test-deployment",
    policy: input.policy,
    knownCriticalExtensions: [],
    policyTrustRoots: [
      { rootId: "policy-root", publicKey: input.policyRoot.publicKey },
    ],
    policySignatureThreshold: 1,
    combination: input.combination,
    certificate: input.certificate,
    certificateTrustRoots: [
      {
        rootId: "certificate-root",
        publicKey: input.certificateRoot.publicKey,
      },
    ],
    certificateSignatureThreshold: 1,
  });

  const claims = authorizationClaims(authorization);
  assert.equal(claims.policyHash, policyHash(input.policy));
  assert.equal(claims.combinationHash, input.certificate.combinationHash);
  assert.equal(claims.deploymentId, "test-deployment");
  assert.equal(
    claims.enabledOperatorVersions.includes("vcp.r2.extract-span@1.0.0"),
    true,
  );
});

test("projection authorization fails closed for unsigned or cross-deployment input", () => {
  const input = createInputs();

  assert.throws(
    () =>
      authorizeProjection({
        deploymentId: "test-deployment",
        policy: { ...input.policy, signatures: [] },
        knownCriticalExtensions: [],
        policyTrustRoots: [
          { rootId: "policy-root", publicKey: input.policyRoot.publicKey },
        ],
        policySignatureThreshold: 1,
        combination: input.combination,
        certificate: input.certificate,
        certificateTrustRoots: [
          {
            rootId: "certificate-root",
            publicKey: input.certificateRoot.publicKey,
          },
        ],
        certificateSignatureThreshold: 1,
      }),
    (error: unknown) =>
      error instanceof AuthorizationError && error.code === "INVALID_POLICY",
  );
  assert.throws(
    () =>
      authorizeProjection({
        deploymentId: "other-deployment",
        policy: input.policy,
        knownCriticalExtensions: [],
        policyTrustRoots: [
          { rootId: "policy-root", publicKey: input.policyRoot.publicKey },
        ],
        policySignatureThreshold: 1,
        combination: input.combination,
        certificate: input.certificate,
        certificateTrustRoots: [
          {
            rootId: "certificate-root",
            publicKey: input.certificateRoot.publicKey,
          },
        ],
        certificateSignatureThreshold: 1,
      }),
    (error: unknown) =>
      error instanceof AuthorizationError &&
      error.code === "INVALID_CERTIFICATE",
  );
});

test("critical extension capability is bound by both policy and combination certificate", () => {
  const extensionId = "vendor/new-security-rule";
  const handler = extensionId + "@1.2.3";
  const valid = createInputs({
    criticalExtensions: [extensionId],
    policyExtensionHandlerVersions: [handler],
  });

  const claims = authorizationClaims(
    authorizeCreatedInput(valid, [extensionId]),
  );
  assert.deepEqual(claims.knownCriticalExtensions, [extensionId]);
  assert.throws(
    () => authorizeCreatedInput(valid, []),
    (error: unknown) =>
      error instanceof AuthorizationError && error.code === "INVALID_POLICY",
  );

  const mismatched = createInputs({
    criticalExtensions: [extensionId],
    policyExtensionHandlerVersions: [handler],
    combinationExtensionHandlerVersions: [extensionId + "@1.2.4"],
  });
  assert.throws(
    () => authorizeCreatedInput(mismatched, [extensionId]),
    (error: unknown) =>
      error instanceof AuthorizationError &&
      error.code === "INVALID_COMBINATION",
  );
});
