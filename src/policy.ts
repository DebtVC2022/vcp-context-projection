import {
  sign as signBytes,
  verify as verifyBytes,
  type KeyObject,
} from "node:crypto";

import { canonicalJson, sha256 } from "./canonical.js";
import type { RiskLevel } from "./protocol.js";

export interface RequiredSafetyPolicy {
  directiveExactText: boolean;
  sourceReachability: boolean;
  conflictVisibility: boolean;
  artifactRecovery: boolean;
  taintNonEscalation: boolean;
}

export interface PolicySignature {
  rootId: string;
  algorithm: "Ed25519";
  signature: string;
}

export interface PolicyPack {
  schemaVersion: "1.0";
  policyId: string;
  policyVersion: string;
  enabledRiskLevels: RiskLevel[];
  enabledOperators: string[];
  enabledOperatorVersions: string[];
  maximumHardBudget: number;
  requiredSafety: RequiredSafetyPolicy;
  criticalExtensions: string[];
  signatures: PolicySignature[];
}

export interface PolicyTrustRoot {
  rootId: string;
  publicKey: KeyObject;
}

export interface PolicyValidation {
  valid: boolean;
  errors: string[];
}

export type SignatureVerification =
  | { valid: true; verifiedRootIds: string[] }
  | { valid: false; verifiedRootIds: string[]; reason: string };

const REQUIRED_SAFETY_FIELDS = [
  "artifactRecovery",
  "conflictVisibility",
  "directiveExactText",
  "sourceReachability",
  "taintNonEscalation",
] as const;

const RISK_LEVELS = new Set<RiskLevel>(["RAW", "R0", "R1", "R2", "R3"]);

const POLICY_FIELDS = new Set([
  "criticalExtensions",
  "enabledOperators",
  "enabledOperatorVersions",
  "enabledRiskLevels",
  "maximumHardBudget",
  "policyId",
  "policyVersion",
  "requiredSafety",
  "schemaVersion",
  "signatures",
]);

const SIGNATURE_FIELDS = new Set(["algorithm", "rootId", "signature"]);

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function canonicalPolicyPayload(policy: PolicyPack): string {
  return canonicalJson({
    schemaVersion: policy.schemaVersion,
    policyId: policy.policyId,
    policyVersion: policy.policyVersion,
    enabledRiskLevels: [...policy.enabledRiskLevels].sort(compareText),
    enabledOperators: [...policy.enabledOperators].sort(compareText),
    enabledOperatorVersions: [...policy.enabledOperatorVersions].sort(
      compareText,
    ),
    maximumHardBudget: policy.maximumHardBudget,
    requiredSafety: policy.requiredSafety,
    criticalExtensions: [...policy.criticalExtensions].sort(compareText),
  });
}

export function policyHash(policy: PolicyPack): string {
  return sha256(canonicalPolicyPayload(policy));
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

function unknownFields(
  value: object,
  allowed: ReadonlySet<string>,
): string[] {
  return Object.keys(value)
    .filter((field) => !allowed.has(field))
    .sort(compareText);
}

function policyShapeErrors(policy: PolicyPack): string[] {
  const errors = unknownFields(policy, POLICY_FIELDS).map(
    (field) => "Unknown PolicyPack field: " + field,
  );
  errors.push(
    ...unknownFields(
      policy.requiredSafety,
      new Set(REQUIRED_SAFETY_FIELDS),
    ).map((field) => "Unknown requiredSafety field: " + field),
  );
  for (const signature of policy.signatures) {
    errors.push(
      ...unknownFields(signature, SIGNATURE_FIELDS).map(
        (field) =>
          "Unknown signature field for root " +
          signature.rootId +
          ": " +
          field,
      ),
    );
  }
  return errors;
}

export function validatePolicyPack(
  policy: PolicyPack,
  knownCriticalExtensions: string[],
): PolicyValidation {
  const errors: string[] = policyShapeErrors(policy);
  try {
    canonicalPolicyPayload(policy);
  } catch (error) {
    errors.push(
      "PolicyPack must contain canonical declarative JSON: " +
        (error instanceof Error ? error.message : "invalid value"),
    );
  }
  if (policy.schemaVersion !== "1.0") {
    errors.push("Unsupported PolicyPack schemaVersion.");
  }
  if (policy.policyId.length === 0) {
    errors.push("policyId must not be empty.");
  }
  if (!/^\d+\.\d+\.\d+$/.test(policy.policyVersion)) {
    errors.push("policyVersion must be a three-part semantic version.");
  }
  if (
    !Number.isInteger(policy.maximumHardBudget) ||
    policy.maximumHardBudget <= 0
  ) {
    errors.push("maximumHardBudget must be a positive integer.");
  }
  if (!policy.enabledRiskLevels.includes("RAW")) {
    errors.push("enabledRiskLevels must include the non-destructive RAW baseline.");
  }
  for (const risk of policy.enabledRiskLevels) {
    if (!RISK_LEVELS.has(risk)) {
      errors.push("Unknown risk level: " + String(risk));
    }
  }
  for (const risk of duplicates(policy.enabledRiskLevels)) {
    errors.push("Duplicate enabled risk level: " + risk);
  }
  if (policy.enabledOperators.some((operatorId) => operatorId.length === 0)) {
    errors.push("enabledOperators cannot contain an empty ID.");
  }
  for (const operatorId of duplicates(policy.enabledOperators)) {
    errors.push("Duplicate enabled operator: " + operatorId);
  }
  const versionBindings = new Map<string, string[]>();
  for (const binding of policy.enabledOperatorVersions) {
    const separator = binding.lastIndexOf("@");
    const operatorId = separator <= 0 ? "" : binding.slice(0, separator);
    const version = separator <= 0 ? "" : binding.slice(separator + 1);
    if (
      operatorId.length === 0 ||
      !/^\d+\.\d+\.\d+$/.test(version) ||
      !policy.enabledOperators.includes(operatorId)
    ) {
      errors.push("Invalid enabled operator version binding: " + binding);
      continue;
    }
    versionBindings.set(operatorId, [
      ...(versionBindings.get(operatorId) ?? []),
      version,
    ]);
  }
  for (const binding of duplicates(policy.enabledOperatorVersions)) {
    errors.push("Duplicate enabled operator version binding: " + binding);
  }
  for (const operatorId of policy.enabledOperators) {
    if (!versionBindings.has(operatorId)) {
      errors.push(
        "Enabled operator has no explicit version binding: " + operatorId,
      );
    }
  }
  for (const field of REQUIRED_SAFETY_FIELDS) {
    if (policy.requiredSafety[field] !== true) {
      errors.push(
        "PolicyPack cannot weaken required safety field: " + field,
      );
    }
  }
  const known = new Set(knownCriticalExtensions);
  for (const extension of policy.criticalExtensions) {
    if (!known.has(extension)) {
      errors.push("Unknown critical extension: " + extension);
    }
  }
  for (const extension of duplicates(policy.criticalExtensions)) {
    errors.push("Duplicate critical extension: " + extension);
  }
  for (const rootId of duplicates(
    policy.signatures.map((signature) => signature.rootId),
  )) {
    errors.push("Duplicate PolicyPack signature root: " + rootId);
  }
  for (const signature of policy.signatures) {
    if (signature.algorithm !== "Ed25519") {
      errors.push("Unsupported signature algorithm for root: " + signature.rootId);
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(signature.signature)) {
      errors.push("Invalid base64 signature for root: " + signature.rootId);
    }
  }
  return { valid: errors.length === 0, errors: errors.sort(compareText) };
}

export function signPolicyPack(
  policy: PolicyPack,
  rootId: string,
  privateKey: KeyObject,
): PolicyPack {
  const shapeErrors = policyShapeErrors(policy);
  if (shapeErrors.length > 0) {
    throw new Error(shapeErrors.join("; "));
  }
  const signature = signBytes(
    null,
    Buffer.from(canonicalPolicyPayload(policy), "utf8"),
    privateKey,
  ).toString("base64");
  const signedByRoot: PolicySignature = {
    rootId,
    algorithm: "Ed25519",
    signature,
  };
  return {
    ...policy,
    signatures: [
      ...policy.signatures.filter((item) => item.rootId !== rootId),
      signedByRoot,
    ].sort((left, right) => compareText(left.rootId, right.rootId)),
  };
}

export function verifyPolicySignatures(
  policy: PolicyPack,
  trustedRoots: PolicyTrustRoot[],
  requiredSignatures: number,
): SignatureVerification {
  const shapeErrors = policyShapeErrors(policy);
  if (shapeErrors.length > 0) {
    return {
      valid: false,
      verifiedRootIds: [],
      reason: shapeErrors.join("; "),
    };
  }
  if (!Number.isInteger(requiredSignatures) || requiredSignatures <= 0) {
    return {
      valid: false,
      verifiedRootIds: [],
      reason: "Signature threshold must be a positive integer.",
    };
  }
  const rootIds = trustedRoots.map((root) => root.rootId);
  if (duplicates(rootIds).length > 0) {
    return {
      valid: false,
      verifiedRootIds: [],
      reason: "Trusted root IDs must be unique.",
    };
  }
  const trusted = new Map(trustedRoots.map((root) => [root.rootId, root]));
  const payload = Buffer.from(canonicalPolicyPayload(policy), "utf8");
  const verifiedRootIds: string[] = [];
  const verifiedRoots = new Set<string>();
  for (const signature of [...policy.signatures].sort((left, right) =>
    compareText(left.rootId, right.rootId),
  )) {
    const root = trusted.get(signature.rootId);
    if (root === undefined || signature.algorithm !== "Ed25519") {
      continue;
    }
    let verified = false;
    try {
      verified = verifyBytes(
        null,
        payload,
        root.publicKey,
        Buffer.from(signature.signature, "base64"),
      );
    } catch {
      verified = false;
    }
    if (verified && !verifiedRoots.has(root.rootId)) {
      verifiedRoots.add(root.rootId);
      verifiedRootIds.push(root.rootId);
    }
  }
  if (verifiedRootIds.length < requiredSignatures) {
    return {
      valid: false,
      verifiedRootIds,
      reason:
        "Verified signature threshold was not met: " +
        verifiedRootIds.length +
        "/" +
        requiredSignatures,
    };
  }
  return { valid: true, verifiedRootIds };
}
