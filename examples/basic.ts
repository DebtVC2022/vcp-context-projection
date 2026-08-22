import {
  MemoryArtifactStore,
  ProjectionTransaction,
  canonicalDigest,
  identityChoice,
  offloadArtifact,
  type ContextUnit,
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

const result = await new ProjectionTransaction().run({
  transactionId: "example-transaction",
  snapshotHash: canonicalDigest("example-snapshot"),
  policyHash: canonicalDigest("example-policy"),
  combinationHash: canonicalDigest("example-combination"),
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
