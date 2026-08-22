import type { ArtifactStore } from "./artifacts.js";
import {
  AuthorizationError,
  authorizationClaims,
  type ProjectionAuthorization,
  type ProjectionAuthorizationClaims,
} from "./authorization.js";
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
  authorization: ProjectionAuthorization;
  acceptanceEvidence?: Record<string, AcceptanceEvidence[]>;
}

export type ProjectionErrorCode =
  | "DUPLICATE_OUTPUT_UNIT"
  | "INVALID_ACCOUNTING"
  | "INVALID_ATTESTATION"
  | "INVALID_ARTIFACT_MAPPING"
  | "UNAUTHORIZED_PROJECTION";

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

const KNOWN_PROOF_TYPES = new Set([
  "artifact_recovery",
  "exact_text",
  "source_span",
  "structural",
  "validator",
]);

const OPERATOR_RISKS = new Map<string, RiskLevel>([
  ["vcp.raw.identity", "RAW"],
  ["vcp.r0.exact-dedupe", "R0"],
  ["vcp.r1.artifact-offload", "R1"],
  ["vcp.r2.extract-span", "R2"],
]);

function canonicalEqual(left: unknown, right: unknown): boolean {
  return canonicalDigest(left) === canonicalDigest(right);
}

function exactDedupeIdentity(unit: ContextUnit): string {
  return canonicalDigest({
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
}

function expectedExactDedupe(sourceUnits: ContextUnit[]): ContextUnit[] {
  const output: ContextUnit[] = [];
  const seen = new Set<string>();
  for (const unit of [...sourceUnits].sort((left, right) =>
    left.zone === right.zone
      ? compareText(left.unitId, right.unitId)
      : left.zone === "stable"
        ? -1
        : 1,
  )) {
    if (unit.kind === "directive" || unit.authority === "user") {
      output.push(unit);
      continue;
    }
    const identity = exactDedupeIdentity(unit);
    if (!seen.has(identity)) {
      seen.add(identity);
      output.push(unit);
    }
  }
  return output;
}

function textPayload(unit: ContextUnit): string | undefined {
  if (unit.originalText !== undefined) {
    return unit.originalText;
  }
  return typeof unit.payload === "object" &&
    unit.payload !== null &&
    !Array.isArray(unit.payload) &&
    typeof unit.payload.text === "string"
    ? unit.payload.text
    : undefined;
}

function sameOptionalMetadata(
  source: ContextUnit,
  output: ContextUnit,
): boolean {
  return (
    source.unitId === output.unitId &&
    source.authority === output.authority &&
    source.trust === output.trust &&
    source.zone === output.zone &&
    canonicalEqual(source.provenance, output.provenance) &&
    canonicalEqual(source.lifecycle ?? null, output.lifecycle ?? null) &&
    canonicalEqual(
      source.criticalExtensions ?? [],
      output.criticalExtensions ?? [],
    )
  );
}

async function r1IsMechanical(
  choice: CompressionChoice,
  sourceUnits: ContextUnit[],
  artifactStore: ArtifactStore | undefined,
): Promise<boolean> {
  const source = sourceUnits[0];
  const output = choice.outputUnits[0];
  const ref = choice.artifactRefs?.[0];
  if (
    sourceUnits.length !== 1 ||
    choice.outputUnits.length !== 1 ||
    choice.artifactRefs?.length !== 1 ||
    source === undefined ||
    output === undefined ||
    ref === undefined ||
    source.kind === "directive" ||
    source.authority === "user" ||
    output.kind !== "artifact_ref" ||
    !sameOptionalMetadata(source, output)
  ) {
    return false;
  }
  const expectedPayload = {
    artifactId: ref.artifactId,
    byteLength: ref.byteLength,
    mediaType: ref.mediaType,
    originalUnitId: source.unitId,
    storageDigest: ref.storageDigest,
  };
  if (!canonicalEqual(output.payload, expectedPayload)) {
    return false;
  }
  if (artifactStore === undefined) {
    return true;
  }
  const text = textPayload(source);
  if (text === undefined) {
    return false;
  }
  try {
    return canonicalEqual(
      [...(await artifactStore.get(ref))],
      [...new TextEncoder().encode(text)],
    );
  } catch {
    return false;
  }
}

function r2IsMechanical(
  choice: CompressionChoice,
  sourceUnits: ContextUnit[],
): boolean {
  const source = sourceUnits[0];
  const output = choice.outputUnits[0];
  if (
    sourceUnits.length !== 1 ||
    choice.outputUnits.length !== 1 ||
    source === undefined ||
    output === undefined ||
    source.kind === "directive" ||
    source.authority === "user" ||
    output.kind !== source.kind ||
    source.unitId !== output.unitId ||
    source.authority !== output.authority ||
    source.trust !== output.trust ||
    source.zone !== output.zone ||
    !canonicalEqual(source.lifecycle ?? null, output.lifecycle ?? null) ||
    !canonicalEqual(
      source.criticalExtensions ?? [],
      output.criticalExtensions ?? [],
    ) ||
    source.provenance.length === 0 ||
    output.provenance.length !== source.provenance.length
  ) {
    return false;
  }
  const text = textPayload(source);
  if (text === undefined) {
    return false;
  }
  const first = output.provenance[0];
  const byteStart = first?.byteStart;
  const byteEnd = first?.byteEnd;
  const sourceBytes = new TextEncoder().encode(text);
  if (
    !Number.isInteger(byteStart) ||
    !Number.isInteger(byteEnd) ||
    byteStart === undefined ||
    byteEnd === undefined ||
    byteStart < 0 ||
    byteEnd <= byteStart ||
    byteEnd > sourceBytes.byteLength
  ) {
    return false;
  }
  for (let index = 0; index < source.provenance.length; index += 1) {
    const sourceRef = source.provenance[index];
    const outputRef = output.provenance[index];
    if (
      sourceRef === undefined ||
      outputRef === undefined ||
      sourceRef.sourceId !== outputRef.sourceId ||
      sourceRef.digest !== outputRef.digest ||
      !canonicalEqual(
        sourceRef.applicability ?? null,
        outputRef.applicability ?? null,
      ) ||
      outputRef.byteStart !== byteStart ||
      outputRef.byteEnd !== byteEnd
    ) {
      return false;
    }
  }
  let selected: string;
  try {
    selected = new TextDecoder("utf-8", { fatal: true }).decode(
      sourceBytes.slice(byteStart, byteEnd),
    );
  } catch {
    return false;
  }
  return canonicalEqual(output.payload, { text: selected });
}

async function choiceMechanicsAreValid(
  choice: CompressionChoice,
  input: ProjectionInput,
): Promise<boolean> {
  if (
    OPERATOR_RISKS.get(choice.attestation.operatorId) !== choice.riskLevel ||
    choice.proofEvidence.some(
      (proof) => !KNOWN_PROOF_TYPES.has(String(proof.proofType)),
    )
  ) {
    return false;
  }
  const sourceById = new Map(input.units.map((unit) => [unit.unitId, unit]));
  const sourceUnits = [...choice.sourceUnitIds]
    .sort(compareText)
    .map((unitId) => sourceById.get(unitId));
  if (sourceUnits.some((unit) => unit === undefined)) {
    return false;
  }
  const sources = sourceUnits as ContextUnit[];
  if (choice.attestation.inputDigest !== canonicalDigest(sources)) {
    return false;
  }
  switch (choice.riskLevel) {
    case "RAW":
      return canonicalEqual(
        sortedUnits(choice.outputUnits),
        sortedUnits(sources),
      );
    case "R0":
      return canonicalEqual(
        choice.outputUnits,
        expectedExactDedupe(sources),
      );
    case "R1":
      return r1IsMechanical(choice, sources, input.artifactStore);
    case "R2":
      return r2IsMechanical(choice, sources);
    case "R3":
      return false;
  }
}

function choiceIsAuthorized(
  choice: CompressionChoice,
  claims: ProjectionAuthorizationClaims,
): boolean {
  const binding =
    choice.attestation.operatorId + "@" + choice.attestation.operatorVersion;
  return (
    claims.enabledRiskLevels.includes(choice.riskLevel) &&
    claims.enabledOperators.includes(choice.attestation.operatorId) &&
    claims.enabledOperatorVersions.includes(binding) &&
    claims.certifiedOperatorVersions.includes(binding)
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
    const claims = authorizationClaims(input.authorization);
    if (
      input.policyHash !== claims.policyHash ||
      input.combinationHash !== claims.combinationHash ||
      canonicalDigest([...input.knownCriticalExtensions].sort(compareText)) !==
        canonicalDigest(claims.knownCriticalExtensions) ||
      input.tokenBudget.hard > claims.maximumHardBudget
    ) {
      throw new AuthorizationError(
        "INVALID_AUTHORIZATION",
        "Projection input is outside the signed authorization scope.",
      );
    }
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
    const knownExtensions = new Set(claims.knownCriticalExtensions);
    const unknownSourceExtensions = [
      ...new Set(
        input.units.flatMap((unit) => unit.criticalExtensions ?? []),
      ),
    ]
      .filter((extension) => !knownExtensions.has(extension))
      .sort(compareText);
    if (unknownSourceExtensions.length > 0) {
      const verdicts: ObligationVerdict[] = baseObligations.map((item) =>
        item.kind === "EXTENSION_CLOSURE"
          ? {
              obligationId: item.obligationId,
              kind: item.kind,
              status: "Fail",
              reason:
                "Unknown critical source extension: " +
                unknownSourceExtensions.join(", "),
              proofRefs: [],
            }
          : {
              obligationId: item.obligationId,
              kind: item.kind,
              status: "NotEvaluated",
              reason: "Source extension preflight failed.",
              proofRefs: [],
            },
      );
      return {
        status: "rejected",
        code: "ValidationFailed",
        reason: "An unknown critical source extension failed closed.",
        safetyCase: rejectedSafetyCase(
          input,
          baseObligations,
          verdicts,
          [],
          ["preflight-rejected:unknown-critical-extension"],
        ),
      };
    }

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
      const invalid: CompressionChoice[] = [];
      for (const choice of solved.choices) {
        if (
          !choiceIsAuthorized(choice, claims) ||
          !attestationIsValid(choice) ||
          !(await choiceMechanicsAreValid(choice, input))
        ) {
          invalid.push(choice);
        }
      }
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
