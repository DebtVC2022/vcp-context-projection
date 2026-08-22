import { generateKeyPairSync } from "node:crypto";

import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  authorizeProjection,
  canonicalDigest,
  evaluateQuality,
  identityChoice,
  issueCombinationCertificate,
  offloadArtifact,
  policyHash,
  signCombinationCertificate,
  signPolicyPack,
  type ContextUnit,
  type PolicyPack,
} from "../src/index.js";

const countTokens = (text: string) => Math.ceil(text.length / 4);
const provenance = (id: string) => [
  { sourceId: "example:" + id, digest: canonicalDigest(id) },
];

const directive: ContextUnit = {
  unitId: "directive",
  kind: "directive",
  authority: "user",
  trust: "trusted",
  provenance: provenance("directive"),
  payload: { text: "Keep this instruction exactly as written." },
  originalText: "Keep this instruction exactly as written.",
  zone: "stable",
};
const logText = "compiler output line\n".repeat(120);
const log: ContextUnit = {
  unitId: "build-log",
  kind: "evidence",
  authority: "evidence",
  trust: "trusted",
  provenance: provenance("build-log"),
  payload: { text: logText },
  zone: "working",
};
const artifacts = new MemoryArtifactStore(
  new TextEncoder().encode("example-deployment-key"),
);
const directiveRaw = identityChoice(
  "directive-component",
  [directive],
  countTokens,
);
const logRaw = identityChoice("log-component", [log], countTokens);
const logOffload = await offloadArtifact(
  "log-component",
  log,
  artifacts,
  countTokens,
);
const policyRoot = generateKeyPairSync("ed25519");
const certificateRoot = generateKeyPairSync("ed25519");
const unsignedPolicy: PolicyPack = {
  schemaVersion: "1.0",
  policyId: "example-policy",
  policyVersion: "1.0.0",
  enabledRiskLevels: ["RAW", "R1"],
  enabledOperators: ["vcp.raw.identity", "vcp.r1.artifact-offload"],
  enabledOperatorVersions: [
    "vcp.raw.identity@1.0.0",
    "vcp.r1.artifact-offload@1.0.0",
  ],
  maximumHardBudget: 10_000,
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
  "example-policy-root",
  policyRoot.privateKey,
);
const combination = {
  sdkVersion: "0.1.0",
  hostVersion: "example-host@1.0.0",
  policyHash: policyHash(policy),
  operatorVersions: [...policy.enabledOperatorVersions],
  modelProfiles: ["example:model@1"],
  adapterVersions: ["artifact:memory@1", "state:none@1"],
  tokenizerVersions: ["example-tokenizer@1"],
  toolProtocolVersions: ["example-tools@1"],
  extensionHandlerVersions: [],
};
const quality = evaluateQuality(
  Array.from({ length: 20_000 }, (_, index) => ({
    taskId: "example-quality-" + index,
    baselineSuccess: true,
    projectedSuccess: true,
    deterministicReplay: true,
    criticalViolation: false,
  })),
  { confidenceDelta: 0.05, nonInferiorityMargin: 0.02 },
);
let certificate = issueCombinationCertificate({
  certificateId: "example-certificate",
  deploymentId: "example-deployment",
  combination,
  quality,
  qualityEvidenceDigest: canonicalDigest("example-quality-evidence"),
});
certificate = signCombinationCertificate(
  certificate,
  "example-certificate-root",
  certificateRoot.privateKey,
);
const authorization = authorizeProjection({
  deploymentId: "example-deployment",
  policy,
  knownCriticalExtensions: [],
  policyTrustRoots: [
    { rootId: "example-policy-root", publicKey: policyRoot.publicKey },
  ],
  policySignatureThreshold: 1,
  combination,
  certificate,
  certificateTrustRoots: [
    {
      rootId: "example-certificate-root",
      publicKey: certificateRoot.publicKey,
    },
  ],
  certificateSignatureThreshold: 1,
});
const claims = authorizationClaims(authorization);

const result = await new ProjectionTransaction().run({
  transactionId: "example-transaction",
  snapshotHash: canonicalDigest("example-snapshot"),
  policyHash: claims.policyHash,
  combinationHash: claims.combinationHash,
  units: [directive, log],
  components: [
    {
      componentId: "directive-component",
      unitIds: [directive.unitId],
      choices: [directiveRaw],
    },
    {
      componentId: "log-component",
      unitIds: [log.unitId],
      choices: [logRaw, logOffload],
    },
  ],
  atomicGroups: [],
  dependencies: [],
  tokenBudget: {
    hard: directiveRaw.tokenCount + logOffload.tokenCount,
  },
  inputTokens: directiveRaw.tokenCount + logRaw.tokenCount,
  executionTokens: 0,
  artifactStore: artifacts,
  knownCriticalExtensions: [],
  authorization,
});

if (result.status !== "committed") {
  throw new Error(result.code + ": " + result.reason);
}

console.log(
  JSON.stringify(
    {
      status: result.status,
      envelopeDigest: result.manifest.envelopeDigest,
      manifestDigest: result.safetyCase.manifestDigest,
      safetyVerdict: result.safetyCase.finalVerdict,
      outputTokens: result.envelope.tokenAccounting.outputTokens,
      artifactCount: result.envelope.artifactRefs.length,
    },
    null,
    2,
  ),
);
