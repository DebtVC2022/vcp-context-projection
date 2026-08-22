import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest, canonicalJson } from "./canonical.js";
import type {
  ArtifactRef,
  CompressionChoice,
  ContextUnit,
  OperatorAttestation,
  ProofEvidence,
  RiskLevel,
} from "./protocol.js";

export const BUILT_IN_OPERATOR_IDS = [
  "vcp.r0.exact-dedupe",
  "vcp.r1.artifact-offload",
  "vcp.r2.extract-span",
] as const;

export type OperatorErrorCode =
  | "INVALID_SOURCE_SPAN"
  | "MISSING_TEXT_PAYLOAD"
  | "UNSAFE_UNIT_KIND";

export class OperatorError extends Error {
  readonly code: OperatorErrorCode;

  constructor(code: OperatorErrorCode, message: string) {
    super(message);
    this.name = "OperatorError";
    this.code = code;
  }
}

export interface CompressionOperator {
  readonly operatorId: string;
  readonly operatorVersion: string;
  readonly riskLevel: RiskLevel;
  readonly deterministic: boolean;
}

type TokenCounter = (text: string) => number;

function unitText(unit: ContextUnit): string {
  if (unit.originalText !== undefined) {
    return unit.originalText;
  }
  if (
    typeof unit.payload === "object" &&
    unit.payload !== null &&
    !Array.isArray(unit.payload) &&
    typeof unit.payload.text === "string"
  ) {
    return unit.payload.text;
  }
  throw new OperatorError(
    "MISSING_TEXT_PAYLOAD",
    "The operator requires a text payload.",
  );
}

function attestation(
  operatorId: string,
  riskLevel: RiskLevel,
  input: unknown,
  output: unknown,
  proofs: ProofEvidence[],
): OperatorAttestation {
  return {
    operatorId,
    operatorVersion: "1.0.0",
    inputDigest: canonicalDigest(input),
    outputDigest: canonicalDigest(output),
    riskLevel,
    proofRefs: proofs.map((proof) => proof.digest).sort(),
  };
}

function stableUnitOrder(left: ContextUnit, right: ContextUnit): number {
  const zone = { stable: 0, working: 1 };
  return (
    zone[left.zone] - zone[right.zone] ||
    left.unitId.localeCompare(right.unitId)
  );
}

function sourceUnitOrder(left: ContextUnit, right: ContextUnit): number {
  return left.unitId.localeCompare(right.unitId);
}

export function identityChoice(
  componentId: string,
  units: ContextUnit[],
  countTokens: TokenCounter,
): CompressionChoice {
  const output = [...units].sort(stableUnitOrder);
  const proofs: ProofEvidence[] = [
    {
      obligationId: "operator:" + componentId,
      proofType: "structural",
      digest: canonicalDigest({
        sourceIds: output.map((unit) => unit.unitId),
        outputDigest: canonicalDigest(output),
      }),
    },
  ];
  return {
    candidateId: componentId + ":raw:identity",
    componentId,
    sourceUnitIds: output.map((unit) => unit.unitId).sort(),
    outputUnits: output,
    riskLevel: "RAW",
    tokenCount: countTokens(
      output.map((unit) => canonicalJson(unit.payload)).join("\n"),
    ),
    utility: output.length,
    proofEvidence: proofs,
    attestation: attestation(
      "vcp.raw.identity",
      "RAW",
      [...units].sort(sourceUnitOrder),
      output,
      proofs,
    ),
  };
}

export function exactDedupe(
  componentId: string,
  units: ContextUnit[],
  countTokens: TokenCounter,
): CompressionChoice {
  const output: ContextUnit[] = [];
  const seen = new Set<string>();
  for (const unit of [...units].sort(stableUnitOrder)) {
    if (unit.kind === "directive" || unit.authority === "user") {
      output.push(unit);
      continue;
    }
    const identity = canonicalDigest({
      authority: unit.authority,
      criticalExtensions: unit.criticalExtensions ?? [],
      kind: unit.kind,
      lifecycle: unit.lifecycle ?? null,
      originalText: unit.originalText ?? null,
      payload: unit.payload,
      provenance: unit.provenance,
      trust: unit.trust,
      zone: unit.zone,
    });
    if (!seen.has(identity)) {
      seen.add(identity);
      output.push(unit);
    }
  }
  const proofs: ProofEvidence[] = [
    {
      obligationId: "operator:" + componentId,
      proofType: "structural",
      digest: canonicalDigest({
        sourceIds: units.map((unit) => unit.unitId).sort(),
        outputIds: output.map((unit) => unit.unitId),
      }),
    },
  ];
  const rendered = output.map((unit) => canonicalJson(unit.payload)).join("\n");
  return {
    candidateId: componentId + ":r0:exact-dedupe",
    componentId,
    sourceUnitIds: units.map((unit) => unit.unitId).sort(),
    outputUnits: output,
    riskLevel: "R0",
    tokenCount: countTokens(rendered),
    utility: output.length,
    proofEvidence: proofs,
    attestation: attestation(
      BUILT_IN_OPERATOR_IDS[0],
      "R0",
      [...units].sort(sourceUnitOrder),
      output,
      proofs,
    ),
  };
}

export async function offloadArtifact(
  componentId: string,
  unit: ContextUnit,
  store: ArtifactStore,
  countTokens: TokenCounter,
): Promise<CompressionChoice & { artifactRefs: ArtifactRef[] }> {
  if (unit.kind === "directive" || unit.authority === "user") {
    throw new OperatorError(
      "UNSAFE_UNIT_KIND",
      "Authoritative user text cannot be replaced by Artifact offload.",
    );
  }
  const text = unitText(unit);
  const bytes = new TextEncoder().encode(text);
  const ref = await store.put(bytes, {
    mediaType: "text/plain; charset=utf-8",
    view: "raw",
  });
  const output: ContextUnit = {
    unitId: unit.unitId,
    kind: "artifact_ref",
    authority: unit.authority,
    trust: unit.trust,
    provenance: unit.provenance,
    zone: unit.zone,
    ...(unit.criticalExtensions === undefined
      ? {}
      : { criticalExtensions: [...unit.criticalExtensions] }),
    payload: {
      artifactId: ref.artifactId,
      byteLength: ref.byteLength,
      mediaType: ref.mediaType,
      originalUnitId: unit.unitId,
      storageDigest: ref.storageDigest,
    },
  };
  const proofs: ProofEvidence[] = [
    {
      obligationId: "recovery:" + unit.unitId,
      proofType: "artifact_recovery",
      digest: ref.storageDigest,
      details: {
        artifactId: ref.artifactId,
        byteLength: ref.byteLength,
      },
    },
  ];
  return {
    candidateId: componentId + ":r1:artifact-offload",
    componentId,
    sourceUnitIds: [unit.unitId],
    outputUnits: [output],
    riskLevel: "R1",
    tokenCount: countTokens(
      "[Artifact " + ref.artifactId + " bytes=" + ref.byteLength + "]",
    ),
    utility: 1,
    proofEvidence: proofs,
    attestation: attestation(
      BUILT_IN_OPERATOR_IDS[1],
      "R1",
      [unit],
      [output],
      proofs,
    ),
    artifactRefs: [ref],
  };
}

export function extractSpan(
  componentId: string,
  unit: ContextUnit,
  byteStart: number,
  byteEnd: number,
  countTokens: TokenCounter,
): CompressionChoice {
  if (unit.kind === "directive" || unit.authority === "user") {
    throw new OperatorError(
      "UNSAFE_UNIT_KIND",
      "Authoritative user text cannot be extractively replaced.",
    );
  }
  const text = unitText(unit);
  const bytes = new TextEncoder().encode(text);
  if (
    !Number.isInteger(byteStart) ||
    !Number.isInteger(byteEnd) ||
    byteStart < 0 ||
    byteEnd <= byteStart ||
    byteEnd > bytes.byteLength
  ) {
    throw new OperatorError(
      "INVALID_SOURCE_SPAN",
      "Source span is outside the UTF-8 byte range.",
    );
  }
  let selected: string;
  try {
    selected = new TextDecoder("utf-8", { fatal: true }).decode(
      bytes.slice(byteStart, byteEnd),
    );
  } catch {
    throw new OperatorError(
      "INVALID_SOURCE_SPAN",
      "Source span does not align to valid UTF-8 boundaries.",
    );
  }
  const output: ContextUnit = {
    unitId: unit.unitId,
    kind: unit.kind,
    authority: unit.authority,
    trust: unit.trust,
    provenance: unit.provenance.map((ref) => ({
      ...ref,
      byteStart,
      byteEnd,
    })),
    payload: { text: selected },
    zone: unit.zone,
    ...(unit.criticalExtensions === undefined
      ? {}
      : { criticalExtensions: [...unit.criticalExtensions] }),
  };
  const proofs: ProofEvidence[] = [
    {
      obligationId: "source-reachability:" + unit.unitId,
      proofType: "source_span",
      digest: canonicalDigest({
        byteEnd,
        byteStart,
        selected,
        sourceUnitId: unit.unitId,
      }),
      details: { byteEnd, byteStart },
    },
  ];
  return {
    candidateId:
      componentId + ":r2:extract-span:" + byteStart + ":" + byteEnd,
    componentId,
    sourceUnitIds: [unit.unitId],
    outputUnits: [output],
    riskLevel: "R2",
    tokenCount: countTokens(selected),
    utility: 1,
    proofEvidence: proofs,
    attestation: attestation(
      BUILT_IN_OPERATOR_IDS[2],
      "R2",
      [unit],
      [output],
      proofs,
    ),
  };
}
