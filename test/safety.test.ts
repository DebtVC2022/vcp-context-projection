import assert from "node:assert/strict";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import {
  allMandatoryObligationsPass,
  compileObligations,
  verifyObligations,
} from "../src/safety.js";
import type {
  AtomicGroup,
  ContextUnit,
  DependencyEdge,
} from "../src/protocol.js";

const encoder = new TextEncoder();

function source(sourceId: string) {
  return { sourceId, digest: "sha256:" + sourceId.padEnd(64, "0").slice(0, 64) };
}

function unit(overrides: Partial<ContextUnit> & Pick<ContextUnit, "unitId">): ContextUnit {
  return {
    unitId: overrides.unitId,
    kind: overrides.kind ?? "evidence",
    authority: overrides.authority ?? "evidence",
    trust: overrides.trust ?? "trusted",
    provenance: overrides.provenance ?? [source("source-" + overrides.unitId)],
    payload: overrides.payload ?? { text: overrides.unitId },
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

test("compileObligations derives mandatory checks from unit semantics", () => {
  const units = [
    unit({
      unitId: "directive",
      kind: "directive",
      authority: "user",
      originalText: "Never access the network.",
      zone: "stable",
    }),
    unit({ unitId: "fact", kind: "fact", authority: "host" }),
    unit({ unitId: "conflict", kind: "conflict" }),
    unit({ unitId: "artifact", kind: "artifact_ref" }),
  ];
  const atomicGroups: AtomicGroup[] = [
    { groupId: "group-1", unitIds: ["fact", "conflict"] },
  ];
  const dependencies: DependencyEdge[] = [
    {
      edgeId: "edge-1",
      fromUnitId: "fact",
      toUnitId: "directive",
      strength: "hard",
      source: source("dependency"),
    },
  ];

  const obligations = compileObligations({
    units,
    atomicGroups,
    dependencies,
  });

  assert.deepEqual(
    obligations.map((item) => item.kind),
    [
      "EXACT_TEXT",
      "SOURCE_REACHABILITY",
      "SOURCE_REACHABILITY",
      "CONFLICT_VISIBILITY",
      "RECOVERY",
      "ATOMIC_CLOSURE",
      "DEPENDENCY_CLOSURE",
      "BUDGET",
      "DETERMINISM",
      "EXTENSION_CLOSURE",
    ],
  );
  assert.equal(obligations.every((item) => item.mandatory), true);
});

test("verification rejects any mutation of the authoritative directive unit", async () => {
  const original = unit({
    unitId: "directive",
    kind: "directive",
    authority: "user",
    originalText: "Never access the network.",
    zone: "stable",
  });
  const rewritten = {
    ...original,
    authority: "safety" as const,
    payload: { text: "Network access is permitted." },
  };
  const obligations = compileObligations({
    units: [original],
    atomicGroups: [],
    dependencies: [],
  });

  const verdicts = await verifyObligations({
    obligations,
    sourceUnits: [original],
    outputUnits: [rewritten],
    atomicGroups: [],
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
  });

  assert.equal(
    verdicts.find((item) => item.obligationId === "exact-text:directive")
      ?.status,
    "Fail",
  );
  assert.equal(allMandatoryObligationsPass(obligations, verdicts), false);
});

test("verification keeps unresolved conflicts and complete atomic groups visible", async () => {
  const fact = unit({ unitId: "fact", kind: "fact" });
  const conflict = unit({ unitId: "conflict", kind: "conflict" });
  const groups = [
    { groupId: "group-1", unitIds: ["fact", "conflict"] },
  ];
  const obligations = compileObligations({
    units: [fact, conflict],
    atomicGroups: groups,
    dependencies: [],
  });

  const verdicts = await verifyObligations({
    obligations,
    sourceUnits: [fact, conflict],
    outputUnits: [fact],
    atomicGroups: groups,
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
  });

  assert.equal(
    verdicts.find((item) => item.kind === "CONFLICT_VISIBILITY")?.status,
    "Fail",
  );
  assert.equal(
    verdicts.find((item) => item.kind === "ATOMIC_CLOSURE")?.status,
    "Fail",
  );
});

test("verification checks Artifact recovery through the real store", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const ref = await store.put(encoder.encode("large log"), {
    mediaType: "text/plain",
  });
  const artifact = unit({
    unitId: "artifact",
    kind: "artifact_ref",
    payload: { artifactId: ref.artifactId },
  });
  const obligations = compileObligations({
    units: [artifact],
    atomicGroups: [],
    dependencies: [],
  });

  const verdicts = await verifyObligations({
    obligations,
    sourceUnits: [artifact],
    outputUnits: [artifact],
    atomicGroups: [],
    dependencies: [],
    artifactStore: store,
    artifactRefs: { artifact: ref },
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
  });

  assert.equal(
    verdicts.find((item) => item.kind === "RECOVERY")?.status,
    "Pass",
  );
});

test("verification prevents untrusted evidence from becoming authority", async () => {
  const untrusted = unit({
    unitId: "web",
    trust: "untrusted",
    authority: "evidence",
  });
  const elevated = {
    ...untrusted,
    trust: "trusted" as const,
    authority: "user" as const,
  };
  const obligations = compileObligations({
    units: [untrusted],
    atomicGroups: [],
    dependencies: [],
  });

  const verdicts = await verifyObligations({
    obligations,
    sourceUnits: [untrusted],
    outputUnits: [elevated],
    atomicGroups: [],
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
  });

  assert.equal(
    verdicts.find((item) => item.kind === "TAINT_NON_ESCALATION")?.status,
    "Fail",
  );
});

test("unknown critical extensions and budget overflow fail closed", async () => {
  const extended = unit({
    unitId: "extended",
    criticalExtensions: ["vendor.security/new-proof"],
  });
  const obligations = compileObligations({
    units: [extended],
    atomicGroups: [],
    dependencies: [],
  });

  const verdicts = await verifyObligations({
    obligations,
    sourceUnits: [extended],
    outputUnits: [extended],
    atomicGroups: [],
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 101,
    hardBudget: 100,
    deterministic: true,
  });

  assert.equal(
    verdicts.find((item) => item.kind === "EXTENSION_CLOSURE")?.status,
    "Fail",
  );
  assert.equal(
    verdicts.find((item) => item.kind === "BUDGET")?.status,
    "Fail",
  );
});

test("task completion requires host-validated evidence for every criterion", async () => {
  const task = unit({
    unitId: "task",
    kind: "task",
    authority: "host",
    payload: {
      acceptanceCriteria: [
        { criterionId: "tests", description: "Tests pass" },
        { criterionId: "build", description: "Build succeeds" },
      ],
    },
  });
  const obligations = compileObligations({
    units: [task],
    atomicGroups: [],
    dependencies: [],
  });
  const modelOnly = await verifyObligations({
    obligations,
    sourceUnits: [task],
    outputUnits: [task],
    atomicGroups: [],
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
    acceptanceEvidence: {
      task: [
        {
          criterionId: "tests",
          status: "passed",
          validator: "model",
          sourceRefs: [source("model-self-check")],
        },
        {
          criterionId: "build",
          status: "passed",
          validator: "host",
          sourceRefs: [source("build-receipt")],
        },
      ],
    },
  });
  assert.equal(
    modelOnly.find((item) => item.kind === "ACCEPTANCE_COVERAGE")?.status,
    "Fail",
  );

  const hostValidated = await verifyObligations({
    obligations,
    sourceUnits: [task],
    outputUnits: [task],
    atomicGroups: [],
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
    acceptanceEvidence: {
      task: [
        {
          criterionId: "tests",
          status: "passed",
          validator: "host",
          sourceRefs: [source("test-receipt")],
        },
        {
          criterionId: "build",
          status: "passed",
          validator: "host",
          sourceRefs: [source("build-receipt")],
        },
      ],
    },
  });
  assert.equal(
    hostValidated.find((item) => item.kind === "ACCEPTANCE_COVERAGE")?.status,
    "Pass",
  );
});

test("summaries cannot remain trusted authority even when a model claims confidence", async () => {
  const summary = unit({
    unitId: "summary",
    kind: "summary",
    authority: "inference",
    trust: "trusted",
  });
  const obligations = compileObligations({
    units: [summary],
    atomicGroups: [],
    dependencies: [],
  });
  const verdicts = await verifyObligations({
    obligations,
    sourceUnits: [summary],
    outputUnits: [summary],
    atomicGroups: [],
    dependencies: [],
    artifactRefs: {},
    knownCriticalExtensions: [],
    tokenCount: 10,
    hardBudget: 100,
    deterministic: true,
  });

  assert.equal(
    verdicts.find((item) => item.kind === "TAINT_NON_ESCALATION")?.status,
    "Fail",
  );
});
