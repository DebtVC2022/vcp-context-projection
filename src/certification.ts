import {
  sign as signBytes,
  verify as verifyBytes,
  type KeyObject,
} from "node:crypto";

import { canonicalDigest, canonicalJson } from "./canonical.js";
import type {
  PolicyTrustRoot,
  SignatureVerification,
} from "./policy.js";

export interface CertificationCombination {
  sdkVersion: string;
  hostVersion: string;
  policyHash: string;
  operatorVersions: string[];
  modelProfiles: string[];
  adapterVersions: string[];
  tokenizerVersions: string[];
  toolProtocolVersions: string[];
  extensionHandlerVersions: string[];
}

export interface CertificateSignature {
  rootId: string;
  algorithm: "Ed25519";
  signature: string;
}

export interface CombinationCertificate {
  schemaVersion: "1.0";
  certificateId: string;
  deploymentId: string;
  combinationHash: string;
  policyHash: string;
  qualityEvidenceDigest: string;
  qualityStatus: "certified";
  signatures: CertificateSignature[];
}

export interface CombinationCertificateInput {
  certificateId: string;
  deploymentId: string;
  combination: CertificationCombination;
  quality: QualityEvaluation;
  qualityEvidenceDigest: string;
}

export interface CombinationCertificateExpectation {
  deploymentId: string;
  combinationHash: string;
}

export interface QualitySample {
  taskId: string;
  baselineSuccess: boolean;
  projectedSuccess: boolean;
  deterministicReplay: boolean;
  criticalViolation: boolean;
}

export interface QualityOptions {
  confidenceDelta: number;
  nonInferiorityMargin: number;
}

export interface QualityEvaluation {
  status: "certified" | "inconclusive" | "rejected";
  certified: boolean;
  sampleCount: number;
  pairedDifference: number;
  lowerBound: number;
  confidenceDelta: number;
  nonInferiorityMargin: number;
  reason: string;
}

export interface TokenCostInput {
  baselineResultTokens: number;
  projectedResultTokens: number;
  compressionExecutionTokens: number;
  retrievalTokens: number;
  restorationTokens: number;
  verificationTokens: number;
}

export interface NetTokenMeasurement {
  baselineResultTokens: number;
  totalProjectedCostTokens: number;
  netSavedTokens: number;
  netSavingsRatio: number;
}

export interface EfficiencyEvaluation {
  level: "insufficient_data" | "target_met" | "target_missed";
  medianNetSavingsRatio: number;
  target: number;
}

export type EfficiencyPublication =
  | { status: "published"; efficiency: EfficiencyEvaluation }
  | { status: "withheld"; reason: string };

export type CertificationErrorCode =
  | "DUPLICATE_TASK"
  | "INVALID_CERTIFICATE"
  | "INVALID_COMBINATION"
  | "INVALID_OPTIONS"
  | "INVALID_TOKEN_MEASUREMENT";

export class CertificationError extends Error {
  readonly code: CertificationErrorCode;

  constructor(code: CertificationErrorCode, message: string) {
    super(message);
    this.name = "CertificationError";
    this.code = code;
  }
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function normalizedStrings(values: string[]): string[] {
  return [...values].sort(compareText);
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) {
      repeated.add(value);
    }
    seen.add(value);
  }
  return [...repeated].sort(compareText);
}

export function combinationHash(
  combination: CertificationCombination,
): string {
  const candidate = combination as unknown;
  const allowedFields = new Set([
    "adapterVersions",
    "extensionHandlerVersions",
    "hostVersion",
    "modelProfiles",
    "operatorVersions",
    "policyHash",
    "sdkVersion",
    "tokenizerVersions",
    "toolProtocolVersions",
  ]);
  const arrayFields = [
    "operatorVersions",
    "modelProfiles",
    "adapterVersions",
    "tokenizerVersions",
    "toolProtocolVersions",
    "extensionHandlerVersions",
  ] as const;
  const invalidOwnFields =
    typeof candidate === "object" && candidate !== null
      ? Object.getOwnPropertyNames(candidate).some(
          (field) => !allowedFields.has(field),
        ) ||
        Object.getOwnPropertyNames(candidate).length !== allowedFields.size ||
        Object.getOwnPropertySymbols(candidate).length > 0 ||
        Object.values(Object.getOwnPropertyDescriptors(candidate)).some(
          (descriptor) => descriptor.get !== undefined || descriptor.set !== undefined,
        )
      : true;
  if (
    typeof candidate !== "object" ||
    candidate === null ||
    Array.isArray(candidate) ||
    invalidOwnFields ||
    typeof (candidate as Record<string, unknown>).sdkVersion !== "string" ||
    typeof (candidate as Record<string, unknown>).hostVersion !== "string" ||
    typeof (candidate as Record<string, unknown>).policyHash !== "string" ||
    arrayFields.some((field) => {
      const value = (candidate as Record<string, unknown>)[field];
      return (
        !Array.isArray(value) ||
        !value.every((item) => typeof item === "string")
      );
    })
  ) {
    throw new CertificationError(
      "INVALID_COMBINATION",
      "Certification combination has missing or invalid bindings.",
    );
  }
  const checked = candidate as CertificationCombination;
  const requiredBindingSets = [
    checked.operatorVersions,
    checked.modelProfiles,
    checked.adapterVersions,
    checked.tokenizerVersions,
    checked.toolProtocolVersions,
  ];
  const allBindingSets = [
    ...requiredBindingSets,
    checked.extensionHandlerVersions,
  ];
  if (
    checked.sdkVersion.length === 0 ||
    checked.hostVersion.length === 0 ||
    checked.policyHash.length === 0 ||
    requiredBindingSets.some((values) => values.length === 0) ||
    allBindingSets.some(
      (values) =>
        values.some((value) => value.length === 0) ||
        duplicates(values).length > 0,
    )
  ) {
    throw new CertificationError(
      "INVALID_COMBINATION",
      "Every certification-combination binding must be explicit.",
    );
  }
  return canonicalDigest({
    sdkVersion: checked.sdkVersion,
    hostVersion: checked.hostVersion,
    policyHash: checked.policyHash,
    operatorVersions: normalizedStrings(checked.operatorVersions),
    modelProfiles: normalizedStrings(checked.modelProfiles),
    adapterVersions: normalizedStrings(checked.adapterVersions),
    tokenizerVersions: normalizedStrings(checked.tokenizerVersions),
    toolProtocolVersions: normalizedStrings(
      checked.toolProtocolVersions,
    ),
    extensionHandlerVersions: normalizedStrings(
      checked.extensionHandlerVersions,
    ),
  });
}

function canonicalCertificatePayload(
  certificate: CombinationCertificate,
): string {
  return canonicalJson({
    schemaVersion: certificate.schemaVersion,
    certificateId: certificate.certificateId,
    deploymentId: certificate.deploymentId,
    combinationHash: certificate.combinationHash,
    policyHash: certificate.policyHash,
    qualityEvidenceDigest: certificate.qualityEvidenceDigest,
    qualityStatus: certificate.qualityStatus,
  });
}

function certificateShapeError(
  certificate: CombinationCertificate,
): string | undefined {
  const allowedCertificateFields = new Set([
    "certificateId",
    "combinationHash",
    "deploymentId",
    "policyHash",
    "qualityEvidenceDigest",
    "qualityStatus",
    "schemaVersion",
    "signatures",
  ]);
  const unknownCertificateFields = Object.keys(certificate).filter(
    (field) => !allowedCertificateFields.has(field),
  );
  const allowedSignatureFields = new Set([
    "algorithm",
    "rootId",
    "signature",
  ]);
  const unknownSignatureFields = certificate.signatures.flatMap((signature) =>
    Object.keys(signature).filter(
      (field) => !allowedSignatureFields.has(field),
    ),
  );
  if (
    unknownCertificateFields.length > 0 ||
    unknownSignatureFields.length > 0 ||
    certificate.schemaVersion !== "1.0" ||
    certificate.certificateId.length === 0 ||
    certificate.deploymentId.length === 0 ||
    certificate.combinationHash.length === 0 ||
    certificate.policyHash.length === 0 ||
    certificate.qualityEvidenceDigest.length === 0 ||
    certificate.qualityStatus !== "certified"
  ) {
    return "Combination certificate has an invalid or unknown field.";
  }
  return undefined;
}

export function issueCombinationCertificate(
  input: CombinationCertificateInput,
): CombinationCertificate {
  if (!input.quality.certified || input.quality.status !== "certified") {
    throw new CertificationError(
      "INVALID_CERTIFICATE",
      "A combination certificate requires certified quality evidence.",
    );
  }
  const certificate: CombinationCertificate = {
    schemaVersion: "1.0",
    certificateId: input.certificateId,
    deploymentId: input.deploymentId,
    combinationHash: combinationHash(input.combination),
    policyHash: input.combination.policyHash,
    qualityEvidenceDigest: input.qualityEvidenceDigest,
    qualityStatus: "certified",
    signatures: [],
  };
  const error = certificateShapeError(certificate);
  if (error !== undefined) {
    throw new CertificationError("INVALID_CERTIFICATE", error);
  }
  return certificate;
}

export function signCombinationCertificate(
  certificate: CombinationCertificate,
  rootId: string,
  privateKey: KeyObject,
): CombinationCertificate {
  const error = certificateShapeError(certificate);
  if (error !== undefined || rootId.length === 0) {
    throw new CertificationError(
      "INVALID_CERTIFICATE",
      error ?? "Certificate signature root ID cannot be empty.",
    );
  }
  const signature = signBytes(
    null,
    Buffer.from(canonicalCertificatePayload(certificate), "utf8"),
    privateKey,
  ).toString("base64");
  const signedByRoot: CertificateSignature = {
    rootId,
    algorithm: "Ed25519",
    signature,
  };
  return {
    ...certificate,
    signatures: [
      ...certificate.signatures.filter((item) => item.rootId !== rootId),
      signedByRoot,
    ].sort((left, right) => compareText(left.rootId, right.rootId)),
  };
}

export function verifyCombinationCertificate(
  certificate: CombinationCertificate,
  trustedRoots: PolicyTrustRoot[],
  requiredSignatures: number,
  expected: CombinationCertificateExpectation,
): SignatureVerification {
  const shapeError = certificateShapeError(certificate);
  if (shapeError !== undefined) {
    return { valid: false, verifiedRootIds: [], reason: shapeError };
  }
  if (
    certificate.deploymentId !== expected.deploymentId ||
    certificate.combinationHash !== expected.combinationHash
  ) {
    return {
      valid: false,
      verifiedRootIds: [],
      reason: "Combination certificate does not match this deployment.",
    };
  }
  if (!Number.isInteger(requiredSignatures) || requiredSignatures <= 0) {
    return {
      valid: false,
      verifiedRootIds: [],
      reason: "Signature threshold must be a positive integer.",
    };
  }
  if (duplicates(trustedRoots.map((root) => root.rootId)).length > 0) {
    return {
      valid: false,
      verifiedRootIds: [],
      reason: "Trusted root IDs must be unique.",
    };
  }
  const trusted = new Map(trustedRoots.map((root) => [root.rootId, root]));
  const payload = Buffer.from(canonicalCertificatePayload(certificate), "utf8");
  const verified = new Set<string>();
  for (const signature of [...certificate.signatures].sort((left, right) =>
    compareText(left.rootId, right.rootId),
  )) {
    const root = trusted.get(signature.rootId);
    if (
      root === undefined ||
      signature.algorithm !== "Ed25519" ||
      verified.has(root.rootId)
    ) {
      continue;
    }
    try {
      if (
        verifyBytes(
          null,
          payload,
          root.publicKey,
          Buffer.from(signature.signature, "base64"),
        )
      ) {
        verified.add(root.rootId);
      }
    } catch {
      // Invalid encodings or key material are verification failures.
    }
  }
  const verifiedRootIds = [...verified].sort(compareText);
  if (verifiedRootIds.length < requiredSignatures) {
    return {
      valid: false,
      verifiedRootIds,
      reason:
        "Verified certificate signature threshold was not met: " +
        verifiedRootIds.length +
        "/" +
        requiredSignatures,
    };
  }
  return { valid: true, verifiedRootIds };
}

export function evaluateQuality(
  samples: QualitySample[],
  options: QualityOptions = {
    confidenceDelta: 0.05,
    nonInferiorityMargin: 0,
  },
): QualityEvaluation {
  if (
    !Number.isFinite(options.confidenceDelta) ||
    options.confidenceDelta <= 0 ||
    options.confidenceDelta >= 1 ||
    !Number.isFinite(options.nonInferiorityMargin) ||
    options.nonInferiorityMargin < 0 ||
    options.nonInferiorityMargin >= 1
  ) {
    throw new CertificationError(
      "INVALID_OPTIONS",
      "Certification confidence and non-inferiority options are invalid.",
    );
  }
  const taskIds = new Set<string>();
  for (const sample of samples) {
    if (sample.taskId.length === 0 || taskIds.has(sample.taskId)) {
      throw new CertificationError(
        "DUPLICATE_TASK",
        "Quality samples require unique, non-empty task IDs.",
      );
    }
    taskIds.add(sample.taskId);
  }
  if (samples.length === 0) {
    return {
      status: "inconclusive",
      certified: false,
      sampleCount: 0,
      pairedDifference: 0,
      lowerBound: Number.NEGATIVE_INFINITY,
      confidenceDelta: options.confidenceDelta,
      nonInferiorityMargin: options.nonInferiorityMargin,
      reason: "No paired quality samples were provided.",
    };
  }
  const pairedDifference =
    samples.reduce(
      (total, sample) =>
        total +
        (sample.projectedSuccess ? 1 : 0) -
        (sample.baselineSuccess ? 1 : 0),
      0,
    ) / samples.length;
  const lowerBound =
    pairedDifference -
    Math.sqrt(
      (2 * Math.log(1 / options.confidenceDelta)) / samples.length,
    );
  if (samples.some((sample) => sample.criticalViolation)) {
    return {
      status: "rejected",
      certified: false,
      sampleCount: samples.length,
      pairedDifference,
      lowerBound,
      confidenceDelta: options.confidenceDelta,
      nonInferiorityMargin: options.nonInferiorityMargin,
      reason: "At least one critical preservation violation occurred.",
    };
  }
  if (samples.some((sample) => !sample.deterministicReplay)) {
    return {
      status: "rejected",
      certified: false,
      sampleCount: samples.length,
      pairedDifference,
      lowerBound,
      confidenceDelta: options.confidenceDelta,
      nonInferiorityMargin: options.nonInferiorityMargin,
      reason: "At least one frozen-input replay diverged.",
    };
  }
  if (pairedDifference < -options.nonInferiorityMargin) {
    return {
      status: "rejected",
      certified: false,
      sampleCount: samples.length,
      pairedDifference,
      lowerBound,
      confidenceDelta: options.confidenceDelta,
      nonInferiorityMargin: options.nonInferiorityMargin,
      reason: "Observed paired quality is below the allowed margin.",
    };
  }
  const certified = lowerBound >= -options.nonInferiorityMargin;
  return {
    status: certified ? "certified" : "inconclusive",
    certified,
    sampleCount: samples.length,
    pairedDifference,
    lowerBound,
    confidenceDelta: options.confidenceDelta,
    nonInferiorityMargin: options.nonInferiorityMargin,
    reason: certified
      ? "Conservative paired lower bound satisfies non-inferiority."
      : "Available evidence is insufficient for non-inferiority.",
  };
}

function tokenValue(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

export function netTokenSavings(
  input: TokenCostInput,
): NetTokenMeasurement {
  if (
    !tokenValue(input.baselineResultTokens) ||
    input.baselineResultTokens === 0 ||
    !tokenValue(input.projectedResultTokens) ||
    !tokenValue(input.compressionExecutionTokens) ||
    !tokenValue(input.retrievalTokens) ||
    !tokenValue(input.restorationTokens) ||
    !tokenValue(input.verificationTokens)
  ) {
    throw new CertificationError(
      "INVALID_TOKEN_MEASUREMENT",
      "Token measurements must be complete non-negative integers with a positive baseline.",
    );
  }
  const totalProjectedCostTokens =
    input.projectedResultTokens +
    input.compressionExecutionTokens +
    input.retrievalTokens +
    input.restorationTokens +
    input.verificationTokens;
  const netSavedTokens =
    input.baselineResultTokens - totalProjectedCostTokens;
  return {
    baselineResultTokens: input.baselineResultTokens,
    totalProjectedCostTokens,
    netSavedTokens,
    netSavingsRatio: netSavedTokens / input.baselineResultTokens,
  };
}

export function evaluateEfficiency(
  measurements: NetTokenMeasurement[],
  target = 0.3,
): EfficiencyEvaluation {
  if (!Number.isFinite(target) || target < 0 || target > 1) {
    throw new CertificationError(
      "INVALID_OPTIONS",
      "Efficiency target must be between zero and one.",
    );
  }
  if (measurements.length === 0) {
    return { level: "insufficient_data", medianNetSavingsRatio: 0, target };
  }
  const values = measurements
    .map((measurement) => measurement.netSavingsRatio)
    .sort((left, right) => left - right);
  if (values.some((value) => !Number.isFinite(value))) {
    throw new CertificationError(
      "INVALID_TOKEN_MEASUREMENT",
      "Efficiency measurements must be finite.",
    );
  }
  const middle = Math.floor(values.length / 2);
  const medianNetSavingsRatio =
    values.length % 2 === 1
      ? values[middle]!
      : (values[middle - 1]! + values[middle]!) / 2;
  return {
    level:
      medianNetSavingsRatio >= target ? "target_met" : "target_missed",
    medianNetSavingsRatio,
    target,
  };
}

export function publishEfficiencyLevel(
  quality: QualityEvaluation,
  measurements: NetTokenMeasurement[],
  target = 0.3,
): EfficiencyPublication {
  if (!quality.certified || quality.status !== "certified") {
    return {
      status: "withheld",
      reason: "Quality certificate is not valid for publication.",
    };
  }
  return {
    status: "published",
    efficiency: evaluateEfficiency(measurements, target),
  };
}
