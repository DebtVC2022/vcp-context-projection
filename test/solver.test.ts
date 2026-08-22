import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";

import { canonicalDigest } from "../src/canonical.js";
import type {
  CompressionChoice,
  ContextUnit,
  ProjectionComponent,
  RiskLevel,
} from "../src/protocol.js";
import {
  mergeAtomicGroups,
  solveProjection,
  SolverError,
} from "../src/solver.js";

function unit(unitId: string): ContextUnit {
  return {
    unitId,
    kind: "evidence",
    authority: "evidence",
    trust: "trusted",
    provenance: [
      {
        sourceId: "source-" + unitId,
        digest: canonicalDigest("source-" + unitId),
      },
    ],
    payload: { text: unitId },
    zone: "working",
  };
}

function choice(
  componentId: string,
  candidateId: string,
  riskLevel: RiskLevel,
  tokenCount: number,
  utility = 1,
  unitIds = [componentId],
): CompressionChoice {
  const outputUnits = unitIds.map(unit);
  return {
    candidateId,
    componentId,
    sourceUnitIds: [...unitIds].sort(),
    outputUnits,
    riskLevel,
    tokenCount,
    utility,
    proofEvidence: [],
    attestation: {
      operatorId: "test." + riskLevel.toLowerCase(),
      operatorVersion: "1.0.0",
      inputDigest: canonicalDigest(unitIds),
      outputDigest: canonicalDigest(outputUnits),
      riskLevel,
      proofRefs: [],
    },
  };
}

function component(
  componentId: string,
  candidates: Array<
    [candidateId: string, risk: RiskLevel, tokens: number, utility?: number]
  >,
): ProjectionComponent {
  return {
    componentId,
    unitIds: [componentId],
    choices: candidates.map(([id, risk, tokens, utility]) =>
      choice(componentId, id, risk, tokens, utility),
    ),
  };
}

test("solver keeps every component RAW when the safest projection fits", () => {
  const result = solveProjection(
    [
      component("a", [
        ["a-r1", "R1", 10],
        ["a-raw", "RAW", 40],
      ]),
      component("b", [
        ["b-r0", "R0", 20],
        ["b-raw", "RAW", 50],
      ]),
    ],
    { hard: 100 },
  );

  assert.equal(result.status, "solved");
  assert.deepEqual(
    result.choices.map((item) => item.candidateId),
    ["a-raw", "b-raw"],
  );
  assert.equal(result.tokenCount, 90);
  assert.deepEqual(result.downgradeTrace, []);
});

test("solver finds a feasible global combination instead of making a bad local choice", () => {
  const result = solveProjection(
    [
      component("a", [
        ["a-raw", "RAW", 80],
        ["a-r0-small-saving", "R0", 79],
      ]),
      component("b", [
        ["b-raw", "RAW", 80],
        ["b-r0-large-saving", "R0", 20],
      ]),
    ],
    { hard: 100 },
  );

  assert.equal(result.status, "solved");
  assert.deepEqual(
    result.choices.map((item) => item.candidateId),
    ["a-raw", "b-r0-large-saving"],
  );
  assert.equal(result.tokenCount, 100);
  assert.deepEqual(result.downgradeTrace, [
    "b:b-raw->b-r0-large-saving:RAW->R0",
  ]);
});

test("equal feasible candidates use utility then stable candidate ID", () => {
  const result = solveProjection(
    [
      component("a", [
        ["a-raw", "RAW", 100],
        ["z-r0", "R0", 20, 2],
        ["b-r0", "R0", 20, 3],
        ["a-r0", "R0", 20, 3],
      ]),
    ],
    { hard: 20 },
  );

  assert.equal(result.status, "solved");
  assert.equal(result.choices[0]?.candidateId, "a-r0");
});

test("solver reports unavailable only when no complete candidate combination fits", () => {
  const result = solveProjection(
    [
      component("a", [
        ["a-raw", "RAW", 80],
        ["a-r2", "R2", 50],
      ]),
      component("b", [
        ["b-raw", "RAW", 70],
        ["b-r2", "R2", 40],
      ]),
    ],
    { hard: 89 },
  );

  assert.deepEqual(result, {
    status: "unavailable",
    code: "SafeCompactionUnavailable",
    minimumTokenCount: 90,
    candidateSetDigest: result.candidateSetDigest,
  });
});

test("candidate order cannot change the solution or frozen-set digest", () => {
  const first = component("a", [
    ["a-raw", "RAW", 100],
    ["b-r1", "R1", 30],
    ["a-r1", "R1", 30],
  ]);
  const second: ProjectionComponent = {
    ...first,
    choices: [...first.choices].reverse(),
  };

  const left = solveProjection([first], { hard: 30 });
  const right = solveProjection([second], { hard: 30 });

  assert.equal(left.candidateSetDigest, right.candidateSetDigest);
  assert.equal(left.status, "solved");
  assert.equal(right.status, "solved");
  assert.equal(left.choices[0]?.candidateId, "a-r1");
  assert.equal(right.choices[0]?.candidateId, "a-r1");
});

test("every component requires a RAW baseline and full source coverage", () => {
  assert.throws(
    () =>
      solveProjection(
        [component("a", [["a-r1", "R1", 10]])],
        { hard: 10 },
      ),
    (error: unknown) =>
      error instanceof SolverError && error.code === "MISSING_RAW_CHOICE",
  );

  const invalid = component("a", [["a-raw", "RAW", 10]]);
  invalid.choices[0] = choice(
    "a",
    "a-raw",
    "RAW",
    10,
    1,
    ["different-unit"],
  );
  assert.throws(
    () => solveProjection([invalid], { hard: 10 }),
    (error: unknown) =>
      error instanceof SolverError && error.code === "INVALID_COMPONENT",
  );
});

test("overlapping AtomicGroups merge transitively into indivisible components", () => {
  const merged = mergeAtomicGroups(
    ["a", "b", "c", "d", "e"],
    [
      { groupId: "g2", unitIds: ["b", "c"] },
      { groupId: "g1", unitIds: ["a", "b"] },
      { groupId: "g3", unitIds: ["d"] },
    ],
  );

  assert.deepEqual(merged, [
    { componentId: "atomic:a+b+c", unitIds: ["a", "b", "c"] },
    { componentId: "atomic:d", unitIds: ["d"] },
    { componentId: "atomic:e", unitIds: ["e"] },
  ]);
});

test("solver remains bounded across a combinatorial candidate matrix", () => {
  const components = Array.from({ length: 12 }, (_, index) =>
    component("scale-" + index.toString().padStart(2, "0"), [
      ["raw-" + index, "RAW", 40, 4],
      ["r0-a-" + index, "R0", 30, 3],
      ["r0-b-" + index, "R0", 20, 2],
      ["r0-c-" + index, "R0", 10, 1],
    ]),
  );

  const started = performance.now();
  const result = solveProjection(components, { hard: 10_000 });
  const elapsedMilliseconds = performance.now() - started;

  assert.equal(result.status, "solved");
  assert.equal(result.choices.every((item) => item.riskLevel === "RAW"), true);
  assert.equal(
    elapsedMilliseconds < 1_000,
    true,
    "solver took " + elapsedMilliseconds.toFixed(1) + "ms",
  );
});
