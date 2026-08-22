import { generateKeyPairSync } from "node:crypto";

import { authorizeProjection } from "../../src/authorization.js";
import {
  issueCombinationCertificate,
  signCombinationCertificate,
  type CertificationCombination,
  type QualityEvaluation,
} from "../../src/certification.js";
import {
  policyHash,
  signPolicyPack,
  type PolicyPack,
} from "../../src/policy.js";
import type { RiskLevel } from "../../src/protocol.js";

const policyRoot = generateKeyPairSync("ed25519");
const certificateRoot = generateKeyPairSync("ed25519");

const quality: QualityEvaluation = {
  status: "certified",
  certified: true,
  sampleCount: 20_000,
  pairedDifference: 0,
  lowerBound: -0.017,
  confidenceDelta: 0.05,
  nonInferiorityMargin: 0.02,
  reason: "Test-only certified quality fixture.",
};

const allOperatorVersions = [
  "vcp.raw.identity@1.0.0",
  "vcp.r0.exact-dedupe@1.0.0",
  "vcp.r1.artifact-offload@1.0.0",
  "vcp.r2.extract-span@1.0.0",
];

function operatorId(binding: string): string {
  return binding.slice(0, binding.lastIndexOf("@"));
}

export function createTestAuthorization(options: {
  enabledRiskLevels?: RiskLevel[];
  enabledOperatorVersions?: string[];
  knownCriticalExtensions?: string[];
} = {}) {
  const enabledOperatorVersions =
    options.enabledOperatorVersions ?? allOperatorVersions;
  const unsignedPolicy: PolicyPack = {
    schemaVersion: "1.0",
    policyId: "projection-test-policy",
    policyVersion: "1.0.0",
    enabledRiskLevels: options.enabledRiskLevels ?? ["RAW", "R0", "R1", "R2"],
    enabledOperators: enabledOperatorVersions.map(operatorId),
    enabledOperatorVersions,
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
  const policy = signPolicyPack(
    unsignedPolicy,
    "test-policy-root",
    policyRoot.privateKey,
  );
  const combination: CertificationCombination = {
    sdkVersion: "0.1.0",
    hostVersion: "projection-test-host@1.0.0",
    policyHash: policyHash(policy),
    operatorVersions: [...enabledOperatorVersions],
    modelProfiles: ["planner:test-model@1"],
    adapterVersions: ["artifact:memory@1", "state:memory@1"],
    tokenizerVersions: ["test-tokenizer@1"],
    toolProtocolVersions: ["test-tools@1"],
    extensionHandlerVersions: [],
  };
  let certificate = issueCombinationCertificate({
    certificateId: "projection-test-certificate",
    deploymentId: "projection-test-deployment",
    combination,
    quality,
    qualityEvidenceDigest: "sha256:projection-test-quality",
  });
  certificate = signCombinationCertificate(
    certificate,
    "test-certificate-root",
    certificateRoot.privateKey,
  );
  return authorizeProjection({
    deploymentId: "projection-test-deployment",
    policy,
    knownCriticalExtensions: options.knownCriticalExtensions ?? [],
    policyTrustRoots: [
      { rootId: "test-policy-root", publicKey: policyRoot.publicKey },
    ],
    policySignatureThreshold: 1,
    combination,
    certificate,
    certificateTrustRoots: [
      {
        rootId: "test-certificate-root",
        publicKey: certificateRoot.publicKey,
      },
    ],
    certificateSignatureThreshold: 1,
  });
}
