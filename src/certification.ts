import { canonicalDigest } from "./canonical.js";

export interface CertificationCombination {
  sdkVersion: string;
  hostVersion: string;
  policyHash: string;
  operatorVersions: string[];
  modelProfiles: string[];
  adapterVersions: string[];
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

export function combinationHash(
  combination: CertificationCombination,
): string {
  if (
    combination.sdkVersion.length === 0 ||
    combination.hostVersion.length === 0 ||
    combination.policyHash.length === 0 ||
    combination.operatorVersions.some((value) => value.length === 0) ||
    combination.modelProfiles.some((value) => value.length === 0) ||
    combination.adapterVersions.some((value) => value.length === 0)
  ) {
    throw new CertificationError(
      "INVALID_COMBINATION",
      "Every certification-combination binding must be explicit.",
    );
  }
  return canonicalDigest({
    sdkVersion: combination.sdkVersion,
    hostVersion: combination.hostVersion,
    policyHash: combination.policyHash,
    operatorVersions: normalizedStrings(combination.operatorVersions),
    modelProfiles: normalizedStrings(combination.modelProfiles),
    adapterVersions: normalizedStrings(combination.adapterVersions),
  });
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
