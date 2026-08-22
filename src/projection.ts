import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest } from "./canonical.js";
import type {
  ArtifactRef,
  AtomicGroup,
  CommittedProjection,
  CompactionManifest,
  CompressionChoice,
  ContextEnvelope,
  ContextUnit,
  DependencyEdge,
  ObligationVerdict,
  PreservationObligation,
  ProjectionComponent,
  ProjectionResult,
  ProjectionSafetyCase,
  RiskLevel,
  TokenAccounting,
  TokenBudget,
} from "./protocol.js";
import {
  type AcceptanceEvidence,
  allMandatoryObligationsPass,
  compileObligations,
  verifyObligations,
} from "./safety.js";
import { solveProjection } from "./solver.js";

export interface ProjectionInput {
  transactionId: string;
  snapshotHash: string;
  policyHash: string;
  combinationHash: string;
  units: ContextUnit[];
  components: ProjectionComponent[];
  atomicGroups: AtomicGroup[];
  dependencies: DependencyEdge[];
  tokenBudget: TokenBudget;
  inputTokens: number;
  executionTokens: number;
  artifactStore?: ArtifactStore;
  artifactRefs?: Readonly<Record<string, ArtifactRef>>;
  knownCriticalExtensions: string[];
  acceptanceEvidence?: Record<string, AcceptanceEvidence[]>;
}

export type ProjectionErrorCode =
  | "DUPLICATE_OUTPUT_UNIT"
  | "INVALID_ACCOUNTING"
  | "INVALID_ATTESTATION"
  | "INVALID_ARTIFACT_MAPPING";

export class ProjectionError extends Error {
  readonly code: ProjectionErrorCode;

  constructor(code: ProjectionErrorCode, message: string) {
    super(message);
    this.name = "ProjectionError";
    this.code = code;
  }
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortedUnits(units: ContextUnit[]): ContextUnit[] {
  return [...units].sort((left, right) =>
    compareText(left.unitId, right.unitId),
  );
}

function tokenAccounting(
  input: ProjectionInput,
  outputTokens: number,
): TokenAccounting {
  if (
    !Number.isInteger(input.inputTokens) ||
    input.inputTokens < 0 ||
    !Number.isInteger(input.executionTokens) ||
    input.executionTokens < 0
  ) {
    throw new ProjectionError(
      "INVALID_ACCOUNTING",
      "Input and execution token counts must be non-negative integers.",
    );
  }
  return {
    hardBudget: input.tokenBudget.hard,
    ...(input.tokenBudget.target === undefined
      ? {}
      : { targetBudget: input.tokenBudget.target }),
    inputTokens: input.inputTokens,
    outputTokens,
    executionTokens: input.executionTokens,
  };
}

function inputDigest(input: ProjectionInput): string {
  return canonicalDigest({
    atomicGroups: [...input.atomicGroups]
      .map((group) => ({
        groupId: group.groupId,
        unitIds: [...group.unitIds].sort(compareText),
      }))
      .sort((left, right) => compareText(left.groupId, right.groupId)),
    combinationHash: input.combinationHash,
    dependencies: [...input.dependencies].sort((left, right) =>
      compareText(left.edgeId, right.edgeId),
    ),
    executionTokens: input.executionTokens,
    inputTokens: input.inputTokens,
    policyHash: input.policyHash,
    snapshotHash: input.snapshotHash,
    tokenBudget: input.tokenBudget,
    transactionId: input.transactionId,
    units: sortedUnits(input.units),
  });
}

function selectedOutput(choices: CompressionChoice[]): ContextUnit[] {
  const units = choices.flatMap((choice) => choice.outputUnits);
  const ids = new Set<string>();
  for (const unit of units) {
    if (ids.has(unit.unitId)) {
      throw new ProjectionError(
        "DUPLICATE_OUTPUT_UNIT",
        "Selected candidates emit the same unit ID: " + unit.unitId,
      );
    }
    ids.add(unit.unitId);
  }
  return sortedUnits(units);
}

function attestationIsValid(choice: CompressionChoice): boolean {
  const proofDigests = new Set(
    choice.proofEvidence.map((evidence) => evidence.digest),
  );
  return (
    choice.attestation.riskLevel === choice.riskLevel &&
    choice.attestation.outputDigest === canonicalDigest(choice.outputUnits) &&
    choice.attestation.proofRefs.every((digest) => proofDigests.has(digest))
  );
}

function artifactMapping(
  input: ProjectionInput,
  choices: CompressionChoice[],
): { byUnit: Record<string, ArtifactRef>; refs: ArtifactRef[] } {
  const byUnit: Record<string, ArtifactRef> = {
    ...(input.artifactRefs ?? {}),
  };
  const refs = new Map<string, ArtifactRef>();
  for (const [unitId, ref] of Object.entries(byUnit)) {
    refs.set(ref.artifactId, ref);
    if (unitId.length === 0) {
      throw new ProjectionError(
        "INVALID_ARTIFACT_MAPPING",
        "Artifact unit IDs cannot be empty.",
      );
    }
  }
  for (const choice of choices) {
    for (const ref of choice.artifactRefs ?? []) {
      refs.set(ref.artifactId, ref);
    }
    for (const output of choice.outputUnits) {
      if (output.kind !== "artifact_ref") {
        continue;
      }
      const artifactId =
        typeof output.payload === "object" &&
        output.payload !== null &&
        !Array.isArray(output.payload) &&
        typeof output.payload.artifactId === "string"
          ? output.payload.artifactId
          : undefined;
      const ref =
        artifactId === undefined
          ? undefined
          : (choice.artifactRefs ?? []).find(
              (candidate) => candidate.artifactId === artifactId,
            ) ?? refs.get(artifactId);
      if (ref === undefined) {
        continue;
      }
      byUnit[output.unitId] = ref;
      refs.set(ref.artifactId, ref);
    }
  }
  return {
    byUnit,
    refs: [...refs.values()].sort((left, right) =>
      compareText(left.artifactId, right.artifactId),
    ),
  };
}

function withRecoveryObligations(
  obligations: PreservationObligation[],
  outputUnits: ContextUnit[],
): PreservationObligation[] {
  const ids = new Set(obligations.map((item) => item.obligationId));
  const result = [...obligations];
  for (const unit of outputUnits) {
    const obligationId = "recovery:" + unit.unitId;
    if (unit.kind === "artifact_ref" && !ids.has(obligationId)) {
      ids.add(obligationId);
      result.push({
        obligationId,
        kind: "RECOVERY",
        mandatory: true,
        subjectIds: [unit.unitId],
      });
    }
  }
  return result;
}

function notEvaluated(
  obligations: PreservationObligation[],
  reason: string,
): ObligationVerdict[] {
  return obligations.map((item) => ({
    obligationId: item.obligationId,
    kind: item.kind,
    status: "NotEvaluated",
    reason,
    proofRefs: [],
  }));
}

function rejectedSafetyCase(
  input: ProjectionInput,
  obligations: PreservationObligation[],
  verdicts: ObligationVerdict[],
  choices: CompressionChoice[],
  trace: string[],
): ProjectionSafetyCase {
  return {
    protocolVersion: "1.0",
    transactionId: input.transactionId,
    obligations,
    verdicts,
    operatorAttestations: choices.map((choice) => choice.attestation),
    downgradeTrace: trace,
    unresolvedConflictIds: input.units
      .filter((unit) => unit.kind === "conflict")
      .map((unit) => unit.unitId)
      .sort(compareText),
    finalVerdict: "reject",
    envelopeDigest: "",
    manifestDigest: "",
  };
}

function envelopeBindingDigest(envelope: ContextEnvelope): string {
  return canonicalDigest({
    ...envelope,
    manifestDigest: "",
    safetyCaseDigest: "",
  });
}

function manifestBindingDigest(manifest: CompactionManifest): string {
  return canonicalDigest({ ...manifest, safetyCaseDigest: "" });
}

export function verifyProjectionBindings(
  projection: CommittedProjection,
): boolean {
  const envelopeDigest = envelopeBindingDigest(projection.envelope);
  const manifestDigest = manifestBindingDigest(projection.manifest);
  const safetyCaseDigest = canonicalDigest(projection.safetyCase);
  return (
    projection.manifest.envelopeDigest === envelopeDigest &&
    projection.safetyCase.envelopeDigest === envelopeDigest &&
    projection.safetyCase.manifestDigest === manifestDigest &&
    projection.envelope.manifestDigest === manifestDigest &&
    projection.envelope.safetyCaseDigest === safetyCaseDigest &&
    projection.manifest.safetyCaseDigest === safetyCaseDigest
  );
}

function implicatedChoices(
  choices: CompressionChoice[],
  verdicts: ObligationVerdict[],
): CompressionChoice[] {
  const failedIds = new Set(
    verdicts
      .filter((verdict) => verdict.status !== "Pass")
      .flatMap((verdict) => {
        const separator = verdict.obligationId.indexOf(":");
        return separator === -1
          ? []
          : [verdict.obligationId.slice(separator + 1)];
      }),
  );
  const direct = choices.filter(
    (choice) =>
      choice.sourceUnitIds.some((id) => failedIds.has(id)) ||
      choice.outputUnits.some((unit) => failedIds.has(unit.unitId)),
  );
  return direct.length > 0
    ? direct
    : choices.filter((choice) => choice.riskLevel !== "RAW");
}

export class ProjectionTransaction {
  async run(input: ProjectionInput): Promise<ProjectionResult> {
    tokenAccounting(input, 0);
    const baseObligations = compileObligations({
      units: sortedUnits(input.units),
      atomicGroups: input.atomicGroups,
      dependencies: input.dependencies,
    });
    const excluded = new Set<string>();
    const maximumRisk: Record<string, RiskLevel> = {};
    const validationTrace: string[] = [];
    let lastObligations = baseObligations;
    let lastVerdicts = notEvaluated(
      baseObligations,
      "No feasible candidate combination was available.",
    );
    let lastChoices: CompressionChoice[] = [];

    while (true) {
      const solved = solveProjection(input.components, input.tokenBudget, {
        excludedCandidateIds: excluded,
        maximumRiskByComponent: maximumRisk,
      });
      if (solved.status === "unavailable") {
        return {
          status: "rejected",
          code: "SafeCompactionUnavailable",
          reason:
            "No complete, validated projection fits the hard token budget.",
          safetyCase: rejectedSafetyCase(
            input,
            lastObligations,
            lastVerdicts,
            lastChoices,
            validationTrace,
          ),
        };
      }

      lastChoices = solved.choices;
      const invalid = solved.choices.filter(
        (choice) => !attestationIsValid(choice),
      );
      if (invalid.length > 0) {
        for (const choice of invalid) {
          excluded.add(choice.candidateId);
          maximumRisk[choice.componentId] = choice.riskLevel;
          validationTrace.push(
            "validation-rejected:" + choice.candidateId + ":invalid-attestation",
          );
        }
        continue;
      }

      let outputUnits: ContextUnit[];
      try {
        outputUnits = selectedOutput(solved.choices);
      } catch (error) {
        if (!(error instanceof ProjectionError)) {
          throw error;
        }
        const risky = solved.choices.filter(
          (choice) => choice.riskLevel !== "RAW",
        );
        if (risky.length === 0) {
          throw error;
        }
        for (const choice of risky) {
          excluded.add(choice.candidateId);
          maximumRisk[choice.componentId] = choice.riskLevel;
          validationTrace.push(
            "validation-rejected:" +
              choice.candidateId +
              ":duplicate-output-unit",
          );
        }
        continue;
      }
      const artifacts = artifactMapping(input, solved.choices);
      const obligations = withRecoveryObligations(
        baseObligations,
        outputUnits,
      );
      const verdicts = await verifyObligations({
        obligations,
        sourceUnits: sortedUnits(input.units),
        outputUnits,
        atomicGroups: input.atomicGroups,
        dependencies: input.dependencies,
        ...(input.artifactStore === undefined
          ? {}
          : { artifactStore: input.artifactStore }),
        artifactRefs: artifacts.byUnit,
        knownCriticalExtensions: [...input.knownCriticalExtensions].sort(
          compareText,
        ),
        tokenCount: solved.tokenCount,
        hardBudget: input.tokenBudget.hard,
        deterministic: true,
        ...(input.acceptanceEvidence === undefined
          ? {}
          : { acceptanceEvidence: input.acceptanceEvidence }),
      });
      lastObligations = obligations;
      lastVerdicts = verdicts;
      if (!allMandatoryObligationsPass(obligations, verdicts)) {
        const implicated = implicatedChoices(solved.choices, verdicts).filter(
          (choice) => choice.riskLevel !== "RAW",
        );
        if (implicated.length === 0) {
          return {
            status: "rejected",
            code: "ValidationFailed",
            reason: "A mandatory preservation obligation failed.",
            safetyCase: rejectedSafetyCase(
              input,
              obligations,
              verdicts,
              solved.choices,
              [...validationTrace, ...solved.downgradeTrace],
            ),
          };
        }
        for (const choice of implicated) {
          excluded.add(choice.candidateId);
          maximumRisk[choice.componentId] = choice.riskLevel;
          validationTrace.push(
            "validation-rejected:" +
              choice.candidateId +
              ":mandatory-obligation",
          );
        }
        continue;
      }

      const accounting = tokenAccounting(input, solved.tokenCount);
      const unresolvedConflictIds = outputUnits
        .filter((unit) => unit.kind === "conflict")
        .map((unit) => unit.unitId)
        .sort(compareText);
      const criticalExtensions = [
        ...new Set(
          outputUnits.flatMap((unit) => unit.criticalExtensions ?? []),
        ),
      ].sort(compareText);
      const trace = [...validationTrace, ...solved.downgradeTrace];
      const envelopeDraft: ContextEnvelope = {
        protocolVersion: "1.0",
        transactionId: input.transactionId,
        snapshotHash: input.snapshotHash,
        policyHash: input.policyHash,
        combinationHash: input.combinationHash,
        stable: outputUnits.filter((unit) => unit.zone === "stable"),
        working: outputUnits.filter((unit) => unit.zone === "working"),
        unresolvedConflictIds,
        artifactRefs: artifacts.refs,
        tokenAccounting: accounting,
        manifestDigest: "",
        safetyCaseDigest: "",
        criticalExtensions,
      };
      const envelopeDigest = envelopeBindingDigest(envelopeDraft);
      const manifestDraft: CompactionManifest = {
        protocolVersion: "1.0",
        transactionId: input.transactionId,
        snapshotHash: input.snapshotHash,
        policyHash: input.policyHash,
        combinationHash: input.combinationHash,
        inputDigest: inputDigest(input),
        candidateSetDigest: solved.candidateSetDigest,
        transformations: solved.choices
          .map((choice) => ({
            componentId: choice.componentId,
            candidateId: choice.candidateId,
            operatorId: choice.attestation.operatorId,
            riskLevel: choice.riskLevel,
            sourceUnitIds: [...choice.sourceUnitIds].sort(compareText),
            outputUnitIds: choice.outputUnits
              .map((unit) => unit.unitId)
              .sort(compareText),
          }))
          .sort((left, right) =>
            compareText(left.componentId, right.componentId),
          ),
        selectedUnitIds: outputUnits.map((unit) => unit.unitId),
        tokenAccounting: accounting,
        downgradeTrace: trace,
        envelopeDigest,
        safetyCaseDigest: "",
      };
      const manifestDigest = manifestBindingDigest(manifestDraft);
      const safetyCase: ProjectionSafetyCase = {
        protocolVersion: "1.0",
        transactionId: input.transactionId,
        obligations,
        verdicts,
        operatorAttestations: solved.choices.map(
          (choice) => choice.attestation,
        ),
        downgradeTrace: trace,
        unresolvedConflictIds,
        finalVerdict: "commit_allowed",
        envelopeDigest,
        manifestDigest,
      };
      const safetyCaseDigest = canonicalDigest(safetyCase);
      const envelope: ContextEnvelope = {
        ...envelopeDraft,
        manifestDigest,
        safetyCaseDigest,
      };
      const manifest: CompactionManifest = {
        ...manifestDraft,
        safetyCaseDigest,
      };
      const committed: CommittedProjection = {
        status: "committed",
        envelope,
        manifest,
        safetyCase,
      };
      if (!verifyProjectionBindings(committed)) {
        throw new ProjectionError(
          "INVALID_ATTESTATION",
          "Projection artifact digests do not bind to each other.",
        );
      }
      return committed;
    }
  }
}
