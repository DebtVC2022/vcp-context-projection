import assert from "node:assert/strict";
import test from "node:test";

import {
  BUILT_IN_RETRIEVAL_ADAPTERS,
  ingestRetrievalCandidates,
  type RetrievalCandidate,
} from "../src/adapters.js";
import { canonicalDigest } from "../src/canonical.js";

function candidate(
  candidateId: string,
  authority: RetrievalCandidate["authority"],
): RetrievalCandidate {
  return {
    candidateId,
    authority,
    payload: { text: candidateId },
    provenance: [
      { sourceId: "retrieval-source", digest: canonicalDigest(candidateId) },
    ],
  };
}

test("retrieval evidence re-enters context as untrusted working material", () => {
  const ingested = ingestRetrievalCandidates(
    "query-1",
    [candidate("evidence-1", "evidence")],
  );

  assert.equal(ingested.contextUnits.length, 1);
  assert.equal(ingested.contextUnits[0]?.trust, "untrusted");
  assert.equal(ingested.contextUnits[0]?.authority, "evidence");
  assert.equal(ingested.contextUnits[0]?.zone, "working");
  assert.deepEqual(ingested.inferenceHints, []);
});

test("unsupported inference is a retrieval hint and never a main-context unit", () => {
  const ingested = ingestRetrievalCandidates(
    "query-1",
    [candidate("hint-1", "inference")],
  );

  assert.deepEqual(ingested.contextUnits, []);
  assert.deepEqual(ingested.inferenceHints, [
    {
      candidateId: "hint-1",
      queryId: "query-1",
      payload: { text: "hint-1" },
      provenance: [
        { sourceId: "retrieval-source", digest: canonicalDigest("hint-1") },
      ],
    },
  ]);
});

test("the SDK ships no built-in retrieval implementation", () => {
  assert.deepEqual(BUILT_IN_RETRIEVAL_ADAPTERS, []);
});
