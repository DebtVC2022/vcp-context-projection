export type JsonPrimitive = boolean | null | number | string;
export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export type Authority =
  | "evidence"
  | "host"
  | "inference"
  | "promoted_repo"
  | "safety"
  | "user";

export type TrustLevel = "mixed" | "trusted" | "untrusted";

export type ContextUnitKind =
  | "artifact_ref"
  | "conflict"
  | "directive"
  | "evidence"
  | "fact"
  | "message"
  | "receipt"
  | "summary"
  | "task";

export type ContextZone = "stable" | "working";

export interface SourceRef {
  sourceId: string;
  digest: string;
  byteStart?: number;
  byteEnd?: number;
  applicability?: JsonValue;
}

export interface UnitLifecycle {
  state: "active" | "cancelled" | "satisfied" | "superseded";
  eventRef?: SourceRef;
}

export interface ContextUnit {
  unitId: string;
  kind: ContextUnitKind;
  authority: Authority;
  trust: TrustLevel;
  provenance: SourceRef[];
  payload: JsonValue;
  zone: ContextZone;
  lifecycle?: UnitLifecycle;
  originalText?: string;
  criticalExtensions?: string[];
}

export interface AtomicGroup {
  groupId: string;
  unitIds: string[];
}

export interface DependencyEdge {
  edgeId: string;
  fromUnitId: string;
  toUnitId: string;
  strength: "hard" | "soft";
  source: SourceRef;
}

export interface ArtifactRef {
  artifactId: string;
  storageDigest: string;
  mediaType: string;
  byteLength: number;
  view: "derived" | "raw" | "redacted";
  storeLocator: string;
  parentArtifactId?: string;
  retentionLease?: string;
  versionLease?: string;
}

export interface ArtifactStat {
  exists: boolean;
  byteLength: number;
  storageDigest: string;
}

export type RiskLevel = "R0" | "R1" | "R2" | "R3" | "RAW";

export const RISK_RANK: Readonly<Record<RiskLevel, number>> = {
  RAW: 0,
  R0: 1,
  R1: 2,
  R2: 3,
  R3: 4,
};

export type ObligationKind =
  | "ACCEPTANCE_COVERAGE"
  | "ATOMIC_CLOSURE"
  | "BUDGET"
  | "CONFLICT_VISIBILITY"
  | "DEPENDENCY_CLOSURE"
  | "DETERMINISM"
  | "DIRECTIVE_LIFECYCLE"
  | "EXACT_TEXT"
  | "EXTENSION_CLOSURE"
  | "RECOVERY"
  | "SOURCE_REACHABILITY"
  | "TAINT_NON_ESCALATION";

export interface PreservationObligation {
  obligationId: string;
  kind: ObligationKind;
  mandatory: boolean;
  subjectIds: string[];
  expected?: JsonValue;
}

export type VerdictStatus = "Fail" | "Missing" | "NotEvaluated" | "Pass";

export interface ObligationVerdict {
  obligationId: string;
  kind: ObligationKind;
  status: VerdictStatus;
  reason: string;
  proofRefs: string[];
}

export interface ProofEvidence {
  obligationId: string;
  proofType:
    | "artifact_recovery"
    | "exact_text"
    | "source_span"
    | "structural"
    | "validator";
  digest: string;
  details?: JsonValue;
}

export interface OperatorAttestation {
  operatorId: string;
  operatorVersion: string;
  inputDigest: string;
  outputDigest: string;
  riskLevel: RiskLevel;
  proofRefs: string[];
}

export interface CompressionChoice {
  candidateId: string;
  componentId: string;
  sourceUnitIds: string[];
  outputUnits: ContextUnit[];
  riskLevel: RiskLevel;
  tokenCount: number;
  utility: number;
  proofEvidence: ProofEvidence[];
  attestation: OperatorAttestation;
  artifactRefs?: ArtifactRef[];
}

export interface ProjectionComponent {
  componentId: string;
  unitIds: string[];
  choices: CompressionChoice[];
}

export interface TokenBudget {
  hard: number;
  target?: number;
}

export interface TokenAccounting {
  hardBudget: number;
  targetBudget?: number;
  inputTokens: number;
  outputTokens: number;
  executionTokens: number;
}

export interface CompactionTransformation {
  componentId: string;
  candidateId: string;
  operatorId: string;
  riskLevel: RiskLevel;
  sourceUnitIds: string[];
  outputUnitIds: string[];
}

export interface CompactionManifest {
  protocolVersion: "1.0";
  transactionId: string;
  snapshotHash: string;
  policyHash: string;
  combinationHash: string;
  inputDigest: string;
  candidateSetDigest: string;
  transformations: CompactionTransformation[];
  selectedUnitIds: string[];
  tokenAccounting: TokenAccounting;
  downgradeTrace: string[];
  envelopeDigest: string;
  safetyCaseDigest: string;
}

export interface ProjectionSafetyCase {
  protocolVersion: "1.0";
  transactionId: string;
  obligations: PreservationObligation[];
  verdicts: ObligationVerdict[];
  operatorAttestations: OperatorAttestation[];
  downgradeTrace: string[];
  unresolvedConflictIds: string[];
  finalVerdict: "commit_allowed" | "reject";
  envelopeDigest: string;
  manifestDigest: string;
}

export interface ContextEnvelope {
  protocolVersion: "1.0";
  transactionId: string;
  snapshotHash: string;
  policyHash: string;
  combinationHash: string;
  stable: ContextUnit[];
  working: ContextUnit[];
  unresolvedConflictIds: string[];
  artifactRefs: ArtifactRef[];
  tokenAccounting: TokenAccounting;
  manifestDigest: string;
  safetyCaseDigest: string;
  criticalExtensions: string[];
}

export interface CommittedProjection {
  status: "committed";
  envelope: ContextEnvelope;
  manifest: CompactionManifest;
  safetyCase: ProjectionSafetyCase;
}

export interface RejectedProjection {
  status: "rejected";
  code: "SafeCompactionUnavailable" | "ValidationFailed";
  reason: string;
  safetyCase: ProjectionSafetyCase;
}

export type ProjectionResult = CommittedProjection | RejectedProjection;
