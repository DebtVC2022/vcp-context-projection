import { canonicalDigest } from "./canonical.js";
import type { JsonValue } from "./protocol.js";

export type ReceiptErrorCode =
  | "CAPABILITY_DENIED"
  | "DUPLICATE_SEGMENT"
  | "INVALID_RECEIPT"
  | "PARALLEL_UNSAFE"
  | "PARTIAL_RESPONSE"
  | "RESOURCE_CONFLICT"
  | "RESPONSE_MISMATCH";

export class ReceiptError extends Error {
  readonly code: ReceiptErrorCode;

  constructor(code: ReceiptErrorCode, message: string) {
    super(message);
    this.name = "ReceiptError";
    this.code = code;
  }
}

export interface DispatchInput {
  dispatchId: string;
  transactionId: string;
  envelopeDigest: string;
  manifestDigest: string;
  safetyCaseDigest: string;
  modelProfileHash: string;
  finalRequest: JsonValue;
}

export interface DispatchReceipt {
  protocolVersion: "1.0";
  receiptId: string;
  dispatchId: string;
  transactionId: string;
  envelopeDigest: string;
  manifestDigest: string;
  safetyCaseDigest: string;
  modelProfileHash: string;
  finalRequestDigest: string;
}

function dispatchCore(input: DispatchInput): Omit<DispatchReceipt, "receiptId"> {
  return {
    protocolVersion: "1.0",
    dispatchId: input.dispatchId,
    transactionId: input.transactionId,
    envelopeDigest: input.envelopeDigest,
    manifestDigest: input.manifestDigest,
    safetyCaseDigest: input.safetyCaseDigest,
    modelProfileHash: input.modelProfileHash,
    finalRequestDigest: canonicalDigest(input.finalRequest),
  };
}

export function createDispatchReceipt(
  input: DispatchInput,
): DispatchReceipt {
  const core = dispatchCore(input);
  return { ...core, receiptId: canonicalDigest(core) };
}

export function verifyDispatchReceipt(
  receipt: DispatchReceipt,
  actualRequest: JsonValue,
  actualModelProfileHash: string,
): boolean {
  const { receiptId, ...core } = receipt;
  return (
    receiptId === canonicalDigest(core) &&
    receipt.finalRequestDigest === canonicalDigest(actualRequest) &&
    receipt.modelProfileHash === actualModelProfileHash
  );
}

export interface ResponseSegmentInput {
  segmentId: string;
  text: string;
  complete: boolean;
}

export interface ResponseSegmentReceipt {
  segmentId: string;
  contentDigest: string;
  complete: boolean;
}

export interface ResponseInput {
  responseId: string;
  streamState: "complete" | "open";
  segments: ResponseSegmentInput[];
}

export interface ResponseReceipt {
  protocolVersion: "1.0";
  receiptId: string;
  dispatchReceiptId: string;
  responseId: string;
  streamState: "complete" | "open";
  segments: ResponseSegmentReceipt[];
}

export function createResponseReceipt(
  dispatch: DispatchReceipt,
  input: ResponseInput,
): ResponseReceipt {
  const { receiptId, ...dispatchCoreValue } = dispatch;
  if (receiptId !== canonicalDigest(dispatchCoreValue)) {
    throw new ReceiptError(
      "INVALID_RECEIPT",
      "Response cannot bind to an invalid dispatch receipt.",
    );
  }
  const ids = new Set<string>();
  const segments = input.segments.map((segment) => {
    if (segment.segmentId.length === 0 || ids.has(segment.segmentId)) {
      throw new ReceiptError(
        "DUPLICATE_SEGMENT",
        "Response segment IDs must be unique and non-empty.",
      );
    }
    ids.add(segment.segmentId);
    return {
      segmentId: segment.segmentId,
      contentDigest: canonicalDigest(segment.text),
      complete: segment.complete,
    };
  });
  if (
    input.streamState === "complete" &&
    segments.some((segment) => !segment.complete)
  ) {
    throw new ReceiptError(
      "PARTIAL_RESPONSE",
      "A completed stream cannot contain a partial segment.",
    );
  }
  const core = {
    protocolVersion: "1.0" as const,
    dispatchReceiptId: dispatch.receiptId,
    responseId: input.responseId,
    streamState: input.streamState,
    segments,
  };
  return { ...core, receiptId: canonicalDigest(core) };
}

function verifyResponseReceipt(receipt: ResponseReceipt): boolean {
  const { receiptId, ...core } = receipt;
  return receiptId === canonicalDigest(core);
}

export function assertActionableResponse(
  receipt: ResponseReceipt,
  segmentId: string,
  localText: string,
): ResponseSegmentReceipt {
  if (!verifyResponseReceipt(receipt)) {
    throw new ReceiptError(
      "INVALID_RECEIPT",
      "Response receipt digest does not match its content.",
    );
  }
  if (receipt.streamState !== "complete") {
    throw new ReceiptError(
      "PARTIAL_RESPONSE",
      "An open response stream is never actionable.",
    );
  }
  const segment = receipt.segments.find((item) => item.segmentId === segmentId);
  if (segment === undefined) {
    throw new ReceiptError(
      "RESPONSE_MISMATCH",
      "Response segment is not covered by the receipt.",
    );
  }
  if (!segment.complete) {
    throw new ReceiptError(
      "PARTIAL_RESPONSE",
      "A partial stream segment is never actionable.",
    );
  }
  if (segment.contentDigest !== canonicalDigest(localText)) {
    throw new ReceiptError(
      "RESPONSE_MISMATCH",
      "Locally visible segment content does not match the receipt.",
    );
  }
  return { ...segment };
}

export interface AgentCapability {
  agentId: string;
  allowedTools: string[];
  allowedScopes: string[];
}

export interface ToolDeclaration {
  toolId: string;
  sideEffect: "idempotent" | "none" | "non_idempotent";
  parallelSafe: boolean;
  executableScopes: boolean;
}

export interface ParallelRequest {
  groupId: string;
  scopeIsolationProof: string;
}

export interface ActionPermitInput {
  permitRequestId: string;
  responseReceipt: ResponseReceipt;
  segmentId: string;
  localSegmentText: string;
  agentCapability: AgentCapability;
  tool: ToolDeclaration;
  requestedScopes: string[];
  expectedResourceVersions: Record<string, string>;
  currentResourceVersions: Record<string, string>;
  idempotencyKey: string;
  parallel?: ParallelRequest;
}

export interface ActionPermit {
  protocolVersion: "1.0";
  permitId: string;
  permitRequestId: string;
  responseReceiptId: string;
  responseSegmentId: string;
  responseSegmentDigest: string;
  agentId: string;
  toolId: string;
  sideEffect: ToolDeclaration["sideEffect"];
  requestedScopes: string[];
  resourceVersions: Record<string, string>;
  idempotencyKey: string;
  parallelGroupId?: string;
  scopeIsolationProof?: string;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortedUnique(values: string[]): string[] {
  return [...new Set(values)].sort(compareText);
}

function sortedRecord(
  record: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(record).sort(([left], [right]) => compareText(left, right)),
  );
}

export function createActionPermit(input: ActionPermitInput): ActionPermit {
  const segment = assertActionableResponse(
    input.responseReceipt,
    input.segmentId,
    input.localSegmentText,
  );
  const scopes = sortedUnique(input.requestedScopes);
  if (
    scopes.length !== input.requestedScopes.length ||
    !input.agentCapability.allowedTools.includes(input.tool.toolId) ||
    scopes.some(
      (scope) => !input.agentCapability.allowedScopes.includes(scope),
    )
  ) {
    throw new ReceiptError(
      "CAPABILITY_DENIED",
      "Agent capability does not authorize the requested tool scope.",
    );
  }
  const expectedKeys = Object.keys(input.expectedResourceVersions).sort(
    compareText,
  );
  if (
    expectedKeys.length !== scopes.length ||
    expectedKeys.some((key, index) => key !== scopes[index]) ||
    scopes.some(
      (scope) =>
        input.expectedResourceVersions[scope] === undefined ||
        input.expectedResourceVersions[scope] !==
          input.currentResourceVersions[scope],
    )
  ) {
    throw new ReceiptError(
      "RESOURCE_CONFLICT",
      "External resource version no longer matches the action precondition.",
    );
  }
  if (input.idempotencyKey.length === 0) {
    throw new ReceiptError(
      "INVALID_RECEIPT",
      "Action permit requires an idempotency key.",
    );
  }
  if (
    input.parallel !== undefined &&
    (!input.tool.parallelSafe ||
      !input.tool.executableScopes ||
      input.parallel.groupId.length === 0 ||
      input.parallel.scopeIsolationProof.length === 0)
  ) {
    throw new ReceiptError(
      "PARALLEL_UNSAFE",
      "Parallel execution requires declared safety, executable scopes, and a guard proof.",
    );
  }
  const core = {
    protocolVersion: "1.0" as const,
    permitRequestId: input.permitRequestId,
    responseReceiptId: input.responseReceipt.receiptId,
    responseSegmentId: segment.segmentId,
    responseSegmentDigest: segment.contentDigest,
    agentId: input.agentCapability.agentId,
    toolId: input.tool.toolId,
    sideEffect: input.tool.sideEffect,
    requestedScopes: scopes,
    resourceVersions: sortedRecord(input.expectedResourceVersions),
    idempotencyKey: input.idempotencyKey,
    ...(input.parallel === undefined
      ? {}
      : {
          parallelGroupId: input.parallel.groupId,
          scopeIsolationProof: input.parallel.scopeIsolationProof,
        }),
  };
  return { ...core, permitId: canonicalDigest(core) };
}

export function assertParallelPermits(permits: ActionPermit[]): void {
  if (permits.length < 2) {
    throw new ReceiptError(
      "PARALLEL_UNSAFE",
      "Parallel verification requires at least two permits.",
    );
  }
  const groupId = permits[0]?.parallelGroupId;
  const scopes = new Set<string>();
  for (const permit of permits) {
    const { permitId, ...core } = permit;
    if (
      permitId !== canonicalDigest(core) ||
      groupId === undefined ||
      permit.parallelGroupId !== groupId ||
      permit.scopeIsolationProof === undefined ||
      permit.scopeIsolationProof.length === 0
    ) {
      throw new ReceiptError(
        "PARALLEL_UNSAFE",
        "Parallel permits do not share a valid guarded group.",
      );
    }
    for (const scope of permit.requestedScopes) {
      if (scopes.has(scope)) {
        throw new ReceiptError(
          "PARALLEL_UNSAFE",
          "Parallel permits have overlapping executable scopes.",
        );
      }
      scopes.add(scope);
    }
  }
}

export interface ActionOutcome {
  actionPermitId: string;
  state:
    | "confirmed"
    | "failed_before_side_effect"
    | "reconciled"
    | "uncertain";
}

export function retryDisposition(
  outcome: ActionOutcome,
): "automatic_retry_allowed" | "reconciliation_required" | "terminal" {
  if (outcome.state === "failed_before_side_effect") {
    return "automatic_retry_allowed";
  }
  if (outcome.state === "uncertain") {
    return "reconciliation_required";
  }
  return "terminal";
}
