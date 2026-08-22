import assert from "node:assert/strict";
import test from "node:test";

import { canonicalDigest } from "../src/canonical.js";
import {
  assertActionableResponse,
  assertParallelPermits,
  createActionPermit,
  createDispatchReceipt,
  createResponseReceipt,
  ReceiptError,
  retryDisposition,
  verifyDispatchReceipt,
} from "../src/receipts.js";

function dispatch() {
  return createDispatchReceipt({
    dispatchId: "dispatch-1",
    transactionId: "tx-1",
    envelopeDigest: canonicalDigest("envelope"),
    manifestDigest: canonicalDigest("manifest"),
    safetyCaseDigest: canonicalDigest("safety"),
    modelProfileHash: canonicalDigest("planner:model-a@2026-08"),
    finalRequest: {
      messages: [{ role: "user", content: "Implement the validated change." }],
      tools: ["write_file"],
    },
  });
}

test("dispatch receipt binds the exact final request and model profile", () => {
  const receipt = dispatch();
  const request = {
    messages: [{ role: "user", content: "Implement the validated change." }],
    tools: ["write_file"],
  };

  assert.equal(
    verifyDispatchReceipt(
      receipt,
      request,
      canonicalDigest("planner:model-a@2026-08"),
    ),
    true,
  );
  assert.equal(
    verifyDispatchReceipt(
      receipt,
      { ...request, hostInjected: "extra instruction" },
      canonicalDigest("planner:model-a@2026-08"),
    ),
    false,
  );
  assert.equal(
    verifyDispatchReceipt(receipt, request, canonicalDigest("other-model")),
    false,
  );
});

test("an open stream is never actionable even when one segment looks complete", () => {
  const response = createResponseReceipt(dispatch(), {
    responseId: "response-1",
    streamState: "open",
    segments: [
      { segmentId: "segment-complete", text: "Write file A.", complete: true },
      { segmentId: "segment-partial", text: "Then dele", complete: false },
    ],
  });

  assert.throws(
    () =>
      assertActionableResponse(
        response,
        "segment-complete",
        "Write file A.",
      ),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "PARTIAL_RESPONSE",
  );
  assert.throws(
    () =>
      assertActionableResponse(
        response,
        "segment-partial",
        "Then dele",
      ),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "PARTIAL_RESPONSE",
  );
  assert.throws(
    () =>
      assertActionableResponse(
        response,
        "segment-complete",
        "Write file B.",
      ),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "PARTIAL_RESPONSE",
  );
});

test("a complete stream with a complete receipt-bound segment is actionable", () => {
  const response = createResponseReceipt(dispatch(), {
    responseId: "response-complete",
    streamState: "complete",
    segments: [
      { segmentId: "segment-complete", text: "Write file A.", complete: true },
    ],
  });

  assert.doesNotThrow(() =>
    assertActionableResponse(
      response,
      "segment-complete",
      "Write file A.",
    ),
  );
  assert.throws(
    () =>
      assertActionableResponse(
        response,
        "segment-complete",
        "Write file B.",
      ),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "RESPONSE_MISMATCH",
  );
});

test("action permits enforce Agent capability and external-resource MVCC", () => {
  const response = createResponseReceipt(dispatch(), {
    responseId: "response-1",
    streamState: "complete",
    segments: [
      { segmentId: "segment-1", text: "Write file A.", complete: true },
    ],
  });
  const base = {
    permitRequestId: "permit-request-1",
    responseReceipt: response,
    segmentId: "segment-1",
    localSegmentText: "Write file A.",
    agentCapability: {
      agentId: "coding-agent",
      allowedTools: ["write_file"],
      allowedScopes: ["repo:file-a"],
    },
    tool: {
      toolId: "write_file",
      sideEffect: "idempotent" as const,
      parallelSafe: true,
      executableScopes: true,
    },
    requestedScopes: ["repo:file-a"],
    expectedResourceVersions: { "repo:file-a": "sha256:old" },
    currentResourceVersions: { "repo:file-a": "sha256:old" },
    idempotencyKey: "write-file-a-v1",
  };

  const permit = createActionPermit(base);
  assert.equal(permit.agentId, "coding-agent");
  assert.equal(permit.toolId, "write_file");
  assert.deepEqual(permit.resourceVersions, { "repo:file-a": "sha256:old" });

  assert.throws(
    () =>
      createActionPermit({
        ...base,
        currentResourceVersions: { "repo:file-a": "sha256:new" },
      }),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "RESOURCE_CONFLICT",
  );
  assert.throws(
    () =>
      createActionPermit({
        ...base,
        requestedScopes: ["repo:file-b"],
      }),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "CAPABILITY_DENIED",
  );
});

test("parallel action requires executable scopes, proof guards, and disjoint permits", () => {
  const response = createResponseReceipt(dispatch(), {
    responseId: "response-1",
    streamState: "complete",
    segments: [
      { segmentId: "segment-1", text: "Write files.", complete: true },
    ],
  });
  function permit(scope: string) {
    return createActionPermit({
      permitRequestId: "permit-" + scope,
      responseReceipt: response,
      segmentId: "segment-1",
      localSegmentText: "Write files.",
      agentCapability: {
        agentId: "coding-agent",
        allowedTools: ["write_file"],
        allowedScopes: [scope],
      },
      tool: {
        toolId: "write_file",
        sideEffect: "idempotent",
        parallelSafe: true,
        executableScopes: true,
      },
      requestedScopes: [scope],
      expectedResourceVersions: { [scope]: "sha256:v1" },
      currentResourceVersions: { [scope]: "sha256:v1" },
      idempotencyKey: "write-" + scope,
      parallel: {
        groupId: "parallel-1",
        scopeIsolationProof: canonicalDigest(scope),
      },
    });
  }

  const first = permit("repo:file-a");
  const second = permit("repo:file-b");
  assert.doesNotThrow(() => assertParallelPermits([first, second]));
  assert.throws(
    () => assertParallelPermits([first, first]),
    (error: unknown) =>
      error instanceof ReceiptError && error.code === "PARALLEL_UNSAFE",
  );
});

test("uncertain side effects require reconciliation and never automatic retry", () => {
  assert.equal(
    retryDisposition({
      actionPermitId: "permit-1",
      state: "failed_before_side_effect",
    }),
    "automatic_retry_allowed",
  );
  assert.equal(
    retryDisposition({ actionPermitId: "permit-1", state: "uncertain" }),
    "reconciliation_required",
  );
  assert.equal(
    retryDisposition({ actionPermitId: "permit-1", state: "confirmed" }),
    "terminal",
  );
});
