import { generateKeyPairSync } from "node:crypto";

import {
  authorizeProjection,
  canonicalDigest,
  issueCombinationCertificate,
  policyHash,
  signCombinationCertificate,
  signPolicyPack,
  type CertificationCombination,
  type PolicyPack,
  type ProjectionAuthorization,
  type QualityEvaluation,
} from "../../src/index.js";

const DEMO_OPERATOR_VERSIONS = [
  "vcp.raw.identity@1.0.0",
  "vcp.r0.exact-dedupe@1.0.0",
  "vcp.r1.artifact-offload@1.0.0",
  "vcp.r2.extract-span@1.0.0",
];

const DEMO_QUALITY: QualityEvaluation = {
  status: "certified",
  certified: true,
  sampleCount: 20_000,
  pairedDifference: 0,
  lowerBound: -0.017,
  confidenceDelta: 0.05,
  nonInferiorityMargin: 0.02,
  reason: "Synthetic demo fixture; not production certification.",
};

function operatorId(binding: string): string {
  return binding.slice(0, binding.lastIndexOf("@"));
}

export function createDemoAuthorization(): ProjectionAuthorization {
  const policyRoot = generateKeyPairSync("ed25519");
  const certificateRoot = generateKeyPairSync("ed25519");
  const unsignedPolicy: PolicyPack = {
    schemaVersion: "1.0",
    policyId: "vcp-non-production-demo-policy",
    policyVersion: "1.0.0",
    enabledRiskLevels: ["RAW", "R0", "R1", "R2"],
    enabledOperators: DEMO_OPERATOR_VERSIONS.map(operatorId),
    enabledOperatorVersions: [...DEMO_OPERATOR_VERSIONS],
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
    "vcp-demo-policy-root",
    policyRoot.privateKey,
  );
  const combination: CertificationCombination = {
    sdkVersion: "0.1.0",
    hostVersion: "vcp-demo-host@1.0.0",
    policyHash: policyHash(policy),
    operatorVersions: [...DEMO_OPERATOR_VERSIONS],
    modelProfiles: ["demo:no-model-call@1"],
    adapterVersions: ["artifact:memory@1", "state:none@1"],
    tokenizerVersions: ["demo-character-estimator@1"],
    toolProtocolVersions: ["demo:no-tools@1"],
    extensionHandlerVersions: [],
  };
  let certificate = issueCombinationCertificate({
    certificateId: "vcp-non-production-demo-certificate",
    deploymentId: "vcp-non-production-demo",
    combination,
    quality: DEMO_QUALITY,
    qualityEvidenceDigest: canonicalDigest(
      "Synthetic demo fixture; not production certification.",
    ),
  });
  certificate = signCombinationCertificate(
    certificate,
    "vcp-demo-certificate-root",
    certificateRoot.privateKey,
  );

  return authorizeProjection({
    deploymentId: "vcp-non-production-demo",
    policy,
    knownCriticalExtensions: [],
    policyTrustRoots: [
      { rootId: "vcp-demo-policy-root", publicKey: policyRoot.publicKey },
    ],
    policySignatureThreshold: 1,
    combination,
    certificate,
    certificateTrustRoots: [
      {
        rootId: "vcp-demo-certificate-root",
        publicKey: certificateRoot.publicKey,
      },
    ],
    certificateSignatureThreshold: 1,
  });
}
