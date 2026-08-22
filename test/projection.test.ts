import assert from "node:assert/strict";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import { canonicalDigest, canonicalJson } from "../src/canonical.js";
import { offloadArtifact } from "../src/operators.js";
import {
  ProjectionTransaction,
  verifyProjectionBindings,
} from "../src/projection.js";
import type {
  CompressionChoice,
  ContextUnit,
  ProjectionComponent,
  RiskLevel,
} from "../src/protocol.js";

function countTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function source(sourceId: string) {
  return { sourceId, digest: canonicalDigest(sourceId) };
}

function unit(
  unitId: string,
  overrides: Partial<ContextUnit> = {},
): ContextUnit {
  return {
    unitId,
    kind: overrides.kind ?? "evidence",
    authority: overrides.authority ?? "evidence",
    trust: overrides.trust ?? "trusted",
    provenance: overrides.provenance ?? [source("source-" + unitId)],
    payload: overrides.payload ?? { text: unitId },
    zone: overrides.zone ?? "working",
    ...(overrides.lifecycle === undefined
      ? {}
      : { lifecycle: overrides.lifecycle }),
    ...(overrides.originalText === undefined
      ? {}
      : { originalText: overrides.originalText }),
    ...(overrides.criticalExtensions === undefined
      ? {}
      : { criticalExtensions: overrides.criticalExtensions }),
  };
}

function choice(
  componentId: string,
  candidateId: string,
  riskLevel: RiskLevel,
  tokenCount: number,
  sourceUnits: ContextUnit[],
  outputUnits = sourceUnits,
): CompressionChoice {
  return {
    candidateId,
    componentId,
    sourceUnitIds: sourceUnits.map((item) => item.unitId).sort(),
    outputUnits,
    riskLevel,
    tokenCount,
    utility: outputUnits.length,
    proofEvidence: [],
    attestation: {
      operatorId: "test." + riskLevel.toLowerCase(),
      operatorVersion: "1.0.0",
      inputDigest: canonicalDigest(sourceUnits),
      outputDigest: canonicalDigest(outputUnits),
      riskLevel,
      proofRefs: [],
    },
  };
}

function component(
  componentId: string,
  units: ContextUnit[],
  choices: CompressionChoice[],
): ProjectionComponent {
  return {
    componentId,
    unitIds: units.map((item) => item.unitId).sort(),
    choices,
  };
}

function baseInput(
  units: ContextUnit[],
  components: ProjectionComponent[],
) {
  return {
    transactionId: "tx-0001",
    snapshotHash: canonicalDigest("snapshot-7"),
    policyHash: canonicalDigest("policy-2"),
    combinationHash: canonicalDigest("combination-3"),
    units,
    components,
    atomicGroups: [],
    dependencies: [],
    tokenBudget: { hard: 100 },
    inputTokens: 250,
    executionTokens: 7,
    knownCriticalExtensions: [],
  };
}

test("transaction atomically returns bound envelope, manifest, and safety case", async () => {
  const store = new MemoryArtifactStore(
    new TextEncoder().encode("deployment-key"),
  );
  const directive = unit("directive", {
    kind: "directive",
    authority: "user",
    originalText: "Never send repository data to the network.",
    zone: "stable",
  });
  const log = unit("log", {
    payload: { text: "diagnostic line\n".repeat(80) },
  });
  const conflict = unit("conflict", {
    kind: "conflict",
    payload: { alternatives: ["keep", "replace"] },
  });
  const logOffload = await offloadArtifact("log-component", log, store, countTokens);
  const components = [
    component("directive-component", [directive], [
      choice("directive-component", "directive-raw", "RAW", 20, [directive]),
    ]),
    component("log-component", [log], [
      choice("log-component", "log-raw", "RAW", 300, [log]),
      logOffload,
    ]),
    component("conflict-component", [conflict], [
      choice("conflict-component", "conflict-raw", "RAW", 10, [conflict]),
    ]),
  ];

  const result = await new ProjectionTransaction().run({
    ...baseInput([directive, log, conflict], components),
    artifactStore: store,
  });

  assert.equal(result.status, "committed");
  assert.equal(verifyProjectionBindings(result), true);
  assert.equal(result.safetyCase.finalVerdict, "commit_allowed");
  assert.equal(
    result.safetyCase.verdicts.every((item) => item.status === "Pass"),
    true,
  );
  assert.equal(result.envelope.stable[0]?.originalText, directive.originalText);
  assert.deepEqual(result.envelope.unresolvedConflictIds, ["conflict"]);
  assert.deepEqual(result.envelope.artifactRefs, logOffload.artifactRefs);
  assert.deepEqual(
    result.manifest.transformations.map((item) => item.candidateId),
    ["conflict-raw", "directive-raw", logOffload.candidateId],
  );
  assert.equal(result.manifest.tokenAccounting.outputTokens <= 100, true);
});

test("frozen inputs replay to byte-identical committed artifacts", async () => {
  const evidence = unit("evidence");
  const choices = [
    choice("evidence-component", "evidence-raw", "RAW", 100, [evidence]),
    choice("evidence-component", "evidence-r0", "R0", 20, [evidence]),
  ];
  const forward = component("evidence-component", [evidence], choices);
  const reverse = component(
    "evidence-component",
    [evidence],
    [...choices].reverse(),
  );
  const transaction = new ProjectionTransaction();

  const first = await transaction.run({
    ...baseInput([evidence], [forward]),
    tokenBudget: { hard: 20 },
  });
  const second = await transaction.run({
    ...baseInput([evidence], [reverse]),
    tokenBudget: { hard: 20 },
  });

  assert.equal(first.status, "committed");
  assert.equal(second.status, "committed");
  assert.equal(canonicalJson(first), canonicalJson(second));
});

test("invalid candidate evidence can only fall back at the same or safer risk", async () => {
  const evidence = unit("evidence");
  const invalid = choice(
    "evidence-component",
    "a-invalid-r0",
    "R0",
    20,
    [evidence],
  );
  invalid.attestation.outputDigest = canonicalDigest("tampered-attestation");
  const valid = choice(
    "evidence-component",
    "b-valid-r0",
    "R0",
    20,
    [evidence],
  );
  const raw = choice(
    "evidence-component",
    "evidence-raw",
    "RAW",
    100,
    [evidence],
  );

  const result = await new ProjectionTransaction().run({
    ...baseInput(
      [evidence],
      [component("evidence-component", [evidence], [raw, valid, invalid])],
    ),
    tokenBudget: { hard: 20 },
  });

  assert.equal(result.status, "committed");
  assert.equal(
    result.manifest.transformations[0]?.candidateId,
    "b-valid-r0",
  );
  assert.equal(
    result.manifest.downgradeTrace.some((item) =>
      item.includes("validation-rejected:a-invalid-r0"),
    ),
    true,
  );
});

test("failed recovery never exposes a partial envelope or manifest", async () => {
  const store = new MemoryArtifactStore(
    new TextEncoder().encode("deployment-key"),
  );
  const log = unit("log", {
    payload: { text: "diagnostic line\n".repeat(80) },
  });
  const offload = await offloadArtifact("log-component", log, store, countTokens);
  const components = [
    component("log-component", [log], [
      choice("log-component", "log-raw", "RAW", 300, [log]),
      offload,
    ]),
  ];

  const result = await new ProjectionTransaction().run({
    ...baseInput([log], components),
    tokenBudget: { hard: offload.tokenCount },
  });

  assert.equal(result.status, "rejected");
  assert.equal("envelope" in result, false);
  assert.equal("manifest" in result, false);
  assert.equal(result.safetyCase.finalVerdict, "reject");
  assert.equal(
    result.safetyCase.verdicts.some(
      (item) => item.kind === "RECOVERY" && item.status !== "Pass",
    ),
    true,
  );
});

test("a compressed rewrite of authoritative user text is rejected", async () => {
  const directive = unit("directive", {
    kind: "directive",
    authority: "user",
    originalText: "Do not delete files.",
    zone: "stable",
  });
  const rewritten = { ...directive, originalText: "Avoid deleting files." };
  const components = [
    component("directive-component", [directive], [
      choice("directive-component", "directive-raw", "RAW", 100, [directive]),
      choice(
        "directive-component",
        "directive-r3",
        "R3",
        10,
        [directive],
        [rewritten],
      ),
    ]),
  ];

  const result = await new ProjectionTransaction().run({
    ...baseInput([directive], components),
    tokenBudget: { hard: 10 },
  });

  assert.equal(result.status, "rejected");
  assert.equal(result.safetyCase.finalVerdict, "reject");
  assert.equal(
    result.safetyCase.verdicts.some(
      (item) => item.kind === "EXACT_TEXT" && item.status === "Fail",
    ),
    true,
  );
});
