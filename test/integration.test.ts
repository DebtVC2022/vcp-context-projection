import assert from "node:assert/strict";
import test from "node:test";

import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  canonicalDigest,
  canonicalJson,
  exactDedupe,
  identityChoice,
  offloadArtifact,
  verifyProjectionBindings,
  type ContextUnit,
  type ProjectionComponent,
} from "../src/index.js";
import { createTestAuthorization } from "./support/authorization.js";

function countTokens(text: string): number {
  return Math.ceil(text.length / 4);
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
    provenance: overrides.provenance ?? [
      { sourceId: "source-" + unitId, digest: canonicalDigest(unitId) },
    ],
    payload: overrides.payload ?? { text: unitId },
    zone: overrides.zone ?? "working",
    ...(overrides.originalText === undefined
      ? {}
      : { originalText: overrides.originalText }),
  };
}

function component(
  componentId: string,
  units: ContextUnit[],
  choices: ProjectionComponent["choices"],
): ProjectionComponent {
  return {
    componentId,
    unitIds: units.map((item) => item.unitId).sort(),
    choices,
  };
}

test("public API completes a local non-destructive projection and replay", async () => {
  const authorization = createTestAuthorization();
  const claims = authorizationClaims(authorization);
  const artifacts = new MemoryArtifactStore(
    new TextEncoder().encode("deployment-key"),
  );
  const directive = unit("directive", {
    kind: "directive",
    authority: "user",
    originalText: "Never access the network and never delete source history.",
    zone: "stable",
  });
  const evidenceA = unit("evidence-a", {
    payload: { text: "TypeScript tests are required." },
  });
  const evidenceB = unit("evidence-b", {
    payload: { text: "TypeScript tests are required." },
    provenance: evidenceA.provenance,
  });
  const logText = "compiler diagnostic line\n".repeat(100);
  const log = unit("log", { payload: { text: logText } });
  const conflict = unit("conflict", {
    kind: "conflict",
    payload: { alternatives: ["retain API", "rename API"] },
  });

  const directiveRaw = identityChoice(
    "directive-component",
    [directive],
    countTokens,
  );
  const evidenceRaw = identityChoice(
    "evidence-component",
    [evidenceA, evidenceB],
    countTokens,
  );
  const evidenceDedupe = exactDedupe(
    "evidence-component",
    [evidenceA, evidenceB],
    countTokens,
  );
  const logRaw = identityChoice("log-component", [log], countTokens);
  const logOffload = await offloadArtifact(
    "log-component",
    log,
    artifacts,
    countTokens,
  );
  const conflictRaw = identityChoice(
    "conflict-component",
    [conflict],
    countTokens,
  );
  const components = [
    component("directive-component", [directive], [directiveRaw]),
    component("evidence-component", [evidenceA, evidenceB], [
      evidenceRaw,
      evidenceDedupe,
    ]),
    component("log-component", [log], [logRaw, logOffload]),
    component("conflict-component", [conflict], [conflictRaw]),
  ];
  const input = {
    transactionId: "integration-transaction",
    snapshotHash: canonicalDigest("snapshot"),
    policyHash: claims.policyHash,
    combinationHash: claims.combinationHash,
    units: [directive, evidenceA, evidenceB, log, conflict],
    components,
    atomicGroups: [
      { groupId: "directive-conflict", unitIds: ["directive", "conflict"] },
    ],
    dependencies: [],
    tokenBudget: {
      hard:
        directiveRaw.tokenCount +
        evidenceDedupe.tokenCount +
        logOffload.tokenCount +
        conflictRaw.tokenCount,
    },
    inputTokens:
      directiveRaw.tokenCount +
      evidenceRaw.tokenCount +
      logRaw.tokenCount +
      conflictRaw.tokenCount,
    executionTokens: 0,
    artifactStore: artifacts,
    knownCriticalExtensions: [],
    authorization,
  };

  const transaction = new ProjectionTransaction();
  const first = await transaction.run(input);
  const replay = await transaction.run({
    ...input,
    components: [...components].reverse().map((item) => ({
      ...item,
      choices: [...item.choices].reverse(),
    })),
  });

  assert.equal(first.status, "committed");
  assert.equal(replay.status, "committed");
  assert.equal(verifyProjectionBindings(first), true);
  assert.equal(canonicalJson(first), canonicalJson(replay));
  assert.equal(first.envelope.stable[0]?.originalText, directive.originalText);
  assert.deepEqual(first.envelope.unresolvedConflictIds, ["conflict"]);
  assert.equal(first.envelope.artifactRefs.length, 1);
  assert.equal(
    new TextDecoder().decode(
      await artifacts.get(first.envelope.artifactRefs[0]!),
    ),
    logText,
  );
  assert.equal(first.safetyCase.finalVerdict, "commit_allowed");
});
