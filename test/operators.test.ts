import assert from "node:assert/strict";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import {
  BUILT_IN_OPERATOR_IDS,
  OperatorError,
  exactDedupe,
  extractSpan,
  offloadArtifact,
} from "../src/operators.js";
import type { ContextUnit } from "../src/protocol.js";

const encoder = new TextEncoder();
const tokenCount = (text: string) => encoder.encode(text).byteLength;

function textUnit(
  unitId: string,
  text: string,
  kind: ContextUnit["kind"] = "evidence",
): ContextUnit {
  return {
    unitId,
    kind,
    authority: kind === "directive" ? "user" : "evidence",
    trust: "trusted",
    provenance: [{ sourceId: unitId, digest: "sha256:" + "a".repeat(64) }],
    payload: { text },
    zone: kind === "directive" ? "stable" : "working",
    ...(kind === "directive" ? { originalText: text } : {}),
  };
}

test("R0 exact dedupe removes duplicate evidence but never directives", () => {
  const evidenceA = textUnit("evidence-a", "same");
  const evidenceB = {
    ...textUnit("evidence-b", "same"),
    provenance: evidenceA.provenance,
  };
  const directiveA = textUnit("directive-a", "Never upload.", "directive");
  const directiveB = textUnit("directive-b", "Never upload.", "directive");

  const choice = exactDedupe(
    "component-1",
    [evidenceA, evidenceB, directiveA, directiveB],
    tokenCount,
  );

  assert.deepEqual(
    choice.outputUnits.map((item) => item.unitId),
    ["directive-a", "directive-b", "evidence-a"],
  );
  assert.equal(choice.riskLevel, "R0");
});

test("R0 exact dedupe retains equal facts from distinct provenance", () => {
  const evidenceA = textUnit("evidence-a", "same");
  const evidenceB = textUnit("evidence-b", "same");

  const choice = exactDedupe(
    "component-1",
    [evidenceA, evidenceB],
    tokenCount,
  );

  assert.deepEqual(
    choice.outputUnits.map((item) => item.unitId),
    ["evidence-a", "evidence-b"],
  );
});

test("R1 offload restores the original bytes through ArtifactStore", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const source = textUnit("log", "line-1\nline-2\nline-3");

  const choice = await offloadArtifact(
    "component-log",
    source,
    store,
    tokenCount,
  );
  const artifactId = (
    choice.outputUnits[0]?.payload as { artifactId: string }
  ).artifactId;
  const ref = choice.artifactRefs[0];

  assert.equal(choice.riskLevel, "R1");
  assert.equal(artifactId, ref?.artifactId);
  assert.equal(
    new TextDecoder().decode(await store.get(ref!)),
    "line-1\nline-2\nline-3",
  );
});

test("R1 preserves critical extension metadata on the Artifact reference", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const source = {
    ...textUnit("extended-log", "line-1\nline-2"),
    criticalExtensions: ["vendor/safety-v1"],
  };

  const choice = await offloadArtifact(
    "component-extended-log",
    source,
    store,
    tokenCount,
  );

  assert.deepEqual(choice.outputUnits[0]?.criticalExtensions, [
    "vendor/safety-v1",
  ]);
});

test("R1 refuses to replace an authoritative user directive", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const directive = textUnit(
    "directive",
    "Never access the network.",
    "directive",
  );

  await assert.rejects(
    offloadArtifact("component-directive", directive, store, tokenCount),
    (error: unknown) =>
      error instanceof OperatorError && error.code === "UNSAFE_UNIT_KIND",
  );
});

test("R2 extracts an exact UTF-8 byte span and records its source range", () => {
  const source = {
    ...textUnit("log", "前缀\nERROR: disk full\n后缀"),
    criticalExtensions: ["vendor/safety-v1"],
  };
  const bytes = encoder.encode("前缀\n");
  const selected = encoder.encode("ERROR: disk full");

  const choice = extractSpan(
    "component-log",
    source,
    bytes.byteLength,
    bytes.byteLength + selected.byteLength,
    tokenCount,
  );
  const output = choice.outputUnits[0]!;

  assert.equal((output.payload as { text: string }).text, "ERROR: disk full");
  assert.equal(output.provenance[0]?.byteStart, bytes.byteLength);
  assert.equal(
    output.provenance[0]?.byteEnd,
    bytes.byteLength + selected.byteLength,
  );
  assert.equal(choice.riskLevel, "R2");
  assert.deepEqual(output.criticalExtensions, ["vendor/safety-v1"]);
});

test("R2 rejects invalid or non-UTF-8-aligned byte spans", () => {
  const source = textUnit("log", "前缀");

  assert.throws(
    () => extractSpan("component-log", source, -1, 2, tokenCount),
    (error: unknown) =>
      error instanceof OperatorError && error.code === "INVALID_SOURCE_SPAN",
  );
  assert.throws(
    () => extractSpan("component-log", source, 1, 2, tokenCount),
    (error: unknown) =>
      error instanceof OperatorError && error.code === "INVALID_SOURCE_SPAN",
  );
});

test("the SDK ships no built-in generative R3 operator", () => {
  assert.deepEqual(BUILT_IN_OPERATOR_IDS, [
    "vcp.r0.exact-dedupe",
    "vcp.r1.artifact-offload",
    "vcp.r2.extract-span",
  ]);
});
