import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest } from "./canonical.js";
import type {
  ArtifactRef,
  AtomicGroup,
  ContextUnit,
  DependencyEdge,
  ObligationKind,
  ObligationVerdict,
  PreservationObligation,
  SourceRef,
} from "./protocol.js";

export interface ObligationInput {
  units: ContextUnit[];
  atomicGroups: AtomicGroup[];
  dependencies: DependencyEdge[];
}

export interface VerificationInput {
  obligations: PreservationObligation[];
  sourceUnits: ContextUnit[];
  outputUnits: ContextUnit[];
  atomicGroups: AtomicGroup[];
  dependencies: DependencyEdge[];
  artifactStore?: ArtifactStore;
  artifactRefs: Record<string, ArtifactRef>;
  knownCriticalExtensions: string[];
  tokenCount: number;
  hardBudget: number;
  deterministic: boolean;
  acceptanceEvidence?: Record<string, AcceptanceEvidence[]>;
}

export interface AcceptanceEvidence {
  criterionId: string;
  status: "failed" | "passed";
  validator: "host" | "model";
  sourceRefs: SourceRef[];
}

function obligation(
  obligationId: string,
  kind: ObligationKind,
  subjectIds: string[],
): PreservationObligation {
  return { obligationId, kind, mandatory: true, subjectIds };
}

export function compileObligations(
  input: ObligationInput,
): PreservationObligation[] {
  const obligations: PreservationObligation[] = [];

  for (const unit of input.units) {
    const active = unit.lifecycle?.state ?? "active";
    if (
      unit.kind === "directive" &&
      unit.authority === "user" &&
      active === "active"
    ) {
      obligations.push(
        obligation("exact-text:" + unit.unitId, "EXACT_TEXT", [unit.unitId]),
      );
      obligations.push(
        obligation(
          "source-reachability:" + unit.unitId,
          "SOURCE_REACHABILITY",
          [unit.unitId],
        ),
      );
    } else if (unit.kind === "fact") {
      obligations.push(
        obligation(
          "source-reachability:" + unit.unitId,
          "SOURCE_REACHABILITY",
          [unit.unitId],
        ),
      );
    }

    if (unit.kind === "conflict") {
      obligations.push(
        obligation(
          "conflict-visibility:" + unit.unitId,
          "CONFLICT_VISIBILITY",
          [unit.unitId],
        ),
      );
    }

    if (unit.kind === "artifact_ref") {
      obligations.push(
        obligation("recovery:" + unit.unitId, "RECOVERY", [unit.unitId]),
      );
    }

    if (
      unit.kind === "task" &&
      typeof unit.payload === "object" &&
      unit.payload !== null &&
      !Array.isArray(unit.payload) &&
      "acceptanceCriteria" in unit.payload
    ) {
      const rawCriteria = unit.payload.acceptanceCriteria;
      const criteria = Array.isArray(rawCriteria)
        ? rawCriteria
            .map((criterion) =>
              typeof criterion === "object" &&
              criterion !== null &&
              !Array.isArray(criterion) &&
              typeof criterion.criterionId === "string"
                ? criterion.criterionId
                : "__invalid_acceptance_schema__",
            )
            .sort()
        : ["__invalid_acceptance_schema__"];
      obligations.push({
        obligationId: "acceptance-coverage:" + unit.unitId,
        kind: "ACCEPTANCE_COVERAGE",
        mandatory: true,
        subjectIds: [unit.unitId],
        expected: criteria,
      });
    }

    if (
      unit.trust !== "trusted" ||
      unit.kind === "summary" ||
      unit.authority === "inference"
    ) {
      obligations.push(
        obligation(
          "taint-non-escalation:" + unit.unitId,
          "TAINT_NON_ESCALATION",
          [unit.unitId],
        ),
      );
    }

    if (unit.lifecycle !== undefined && unit.lifecycle.state !== "active") {
      obligations.push(
        obligation(
          "directive-lifecycle:" + unit.unitId,
          "DIRECTIVE_LIFECYCLE",
          [unit.unitId],
        ),
      );
    }
  }

  for (const group of input.atomicGroups) {
    obligations.push(
      obligation(
        "atomic-closure:" + group.groupId,
        "ATOMIC_CLOSURE",
        [...group.unitIds].sort(),
      ),
    );
  }

  for (const edge of input.dependencies) {
    if (edge.strength === "hard") {
      obligations.push(
        obligation(
          "dependency-closure:" + edge.edgeId,
          "DEPENDENCY_CLOSURE",
          [edge.fromUnitId, edge.toUnitId],
        ),
      );
    }
  }

  obligations.push(obligation("budget", "BUDGET", []));
  obligations.push(obligation("determinism", "DETERMINISM", []));
  obligations.push(
    obligation("extension-closure", "EXTENSION_CLOSURE", []),
  );
  return obligations;
}

function verdict(
  item: PreservationObligation,
  status: ObligationVerdict["status"],
  reason: string,
  proofValue?: unknown,
): ObligationVerdict {
  return {
    obligationId: item.obligationId,
    kind: item.kind,
    status,
    reason,
    proofRefs:
      proofValue === undefined
        ? []
        : ["mechanical:" + canonicalDigest(proofValue)],
  };
}

function authorityRank(authority: ContextUnit["authority"]): number {
  return {
    inference: 0,
    evidence: 1,
    promoted_repo: 2,
    user: 3,
    host: 4,
    safety: 5,
  }[authority];
}

function hasSource(unit: ContextUnit | undefined): boolean {
  return (
    unit !== undefined &&
    unit.provenance.length > 0 &&
    unit.provenance.every(
      (source) => source.sourceId.length > 0 && source.digest.length > 0,
    )
  );
}

async function verifyOne(
  item: PreservationObligation,
  input: VerificationInput,
  sourceById: Map<string, ContextUnit>,
  outputById: Map<string, ContextUnit>,
): Promise<ObligationVerdict> {
  switch (item.kind) {
    case "EXACT_TEXT": {
      const id = item.subjectIds[0];
      const source = id === undefined ? undefined : sourceById.get(id);
      const output = id === undefined ? undefined : outputById.get(id);
      const passed =
        source?.originalText !== undefined &&
        output !== undefined &&
        canonicalDigest(output) === canonicalDigest(source);
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Authoritative text is byte-for-byte unchanged."
          : "Authoritative text is missing or rewritten.",
        passed ? { id, unitDigest: canonicalDigest(source) } : undefined,
      );
    }
    case "SOURCE_REACHABILITY": {
      const id = item.subjectIds[0];
      const output = id === undefined ? undefined : outputById.get(id);
      const passed = hasSource(output);
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Output retains at least one valid source reference."
          : "Output has no reachable source.",
        passed ? output?.provenance : undefined,
      );
    }
    case "CONFLICT_VISIBILITY": {
      const id = item.subjectIds[0];
      const output = id === undefined ? undefined : outputById.get(id);
      const passed = output?.kind === "conflict";
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Unresolved conflict remains visible."
          : "Unresolved conflict was omitted.",
        passed ? id : undefined,
      );
    }
    case "RECOVERY": {
      const id = item.subjectIds[0];
      if (id === undefined) {
        return verdict(item, "Fail", "Recovery obligation has no subject.");
      }
      const ref = input.artifactRefs[id];
      if (ref === undefined || input.artifactStore === undefined) {
        return verdict(
          item,
          "Missing",
          "Artifact reference or ArtifactStore is unavailable.",
        );
      }
      try {
        const stat = await input.artifactStore.stat(ref);
        const passed =
          stat.exists &&
          stat.storageDigest === ref.storageDigest &&
          stat.byteLength === ref.byteLength;
        return verdict(
          item,
          passed ? "Pass" : "Fail",
          passed
            ? "Artifact is present and integrity-checked."
            : "Artifact is not currently recoverable.",
          passed ? stat : undefined,
        );
      } catch {
        return verdict(
          item,
          "Fail",
          "Artifact integrity verification failed.",
        );
      }
    }
    case "TAINT_NON_ESCALATION": {
      const id = item.subjectIds[0];
      const source = id === undefined ? undefined : sourceById.get(id);
      const output = id === undefined ? undefined : outputById.get(id);
      const passed =
        source !== undefined &&
        output !== undefined &&
        authorityRank(output.authority) <= authorityRank(source.authority) &&
        output.trust !== "trusted";
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Untrusted influence did not gain authority."
          : "Untrusted influence was omitted or elevated.",
        passed
          ? { authority: output?.authority, trust: output?.trust }
          : undefined,
      );
    }
    case "ATOMIC_CLOSURE": {
      const selected = item.subjectIds.filter((id) => outputById.has(id));
      const passed =
        selected.length === 0 || selected.length === item.subjectIds.length;
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Atomic component is wholly selected or wholly absent."
          : "Atomic component was split.",
        passed ? selected : undefined,
      );
    }
    case "DEPENDENCY_CLOSURE": {
      const from = item.subjectIds[0];
      const to = item.subjectIds[1];
      const passed =
        from === undefined ||
        !outputById.has(from) ||
        (to !== undefined && outputById.has(to));
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Every selected hard dependency is closed."
          : "A selected unit is missing its hard dependency.",
        passed ? item.subjectIds : undefined,
      );
    }
    case "DIRECTIVE_LIFECYCLE": {
      const id = item.subjectIds[0];
      const source = id === undefined ? undefined : sourceById.get(id);
      const output = id === undefined ? undefined : outputById.get(id);
      const passed =
        source?.lifecycle?.eventRef !== undefined &&
        (output === undefined ||
          output.lifecycle?.state === source.lifecycle.state);
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Directive transition is backed by a trusted event."
          : "Directive transition has no valid lifecycle event.",
        passed ? source?.lifecycle : undefined,
      );
    }
    case "BUDGET": {
      const passed = input.tokenCount <= input.hardBudget;
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed ? "Projection fits the hard budget." : "Hard budget exceeded.",
        passed
          ? { hardBudget: input.hardBudget, tokenCount: input.tokenCount }
          : undefined,
      );
    }
    case "DETERMINISM":
      return verdict(
        item,
        input.deterministic ? "Pass" : "Fail",
        input.deterministic
          ? "Candidate set and solver are frozen and deterministic."
          : "Projection was not produced deterministically.",
        input.deterministic ? true : undefined,
      );
    case "EXTENSION_CLOSURE": {
      const known = new Set(input.knownCriticalExtensions);
      const sourceExtensions = new Set(
        input.sourceUnits.flatMap((unit) => unit.criticalExtensions ?? []),
      );
      const outputExtensions = new Set(
        input.outputUnits.flatMap((unit) => unit.criticalExtensions ?? []),
      );
      const unknown = [...new Set([...sourceExtensions, ...outputExtensions])]
        .filter((extension) => !known.has(extension))
        .sort();
      const stripped = [...sourceExtensions]
        .filter((extension) => !outputExtensions.has(extension))
        .sort();
      const passed = unknown.length === 0 && stripped.length === 0;
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Every critical extension is understood."
          : [
              ...(unknown.length === 0
                ? []
                : ["Unknown critical extension: " + unknown.join(", ")]),
              ...(stripped.length === 0
                ? []
                : ["Stripped critical extension: " + stripped.join(", ")]),
            ].join("; "),
        passed ? input.knownCriticalExtensions : undefined,
      );
    }
    case "ACCEPTANCE_COVERAGE": {
      const taskId = item.subjectIds[0];
      const expected = Array.isArray(item.expected)
        ? item.expected.filter(
            (criterion): criterion is string => typeof criterion === "string",
          )
        : [];
      const evidence =
        taskId === undefined ? [] : (input.acceptanceEvidence?.[taskId] ?? []);
      const byCriterion = new Map(
        evidence.map((entry) => [entry.criterionId, entry]),
      );
      const passed =
        taskId !== undefined &&
        outputById.has(taskId) &&
        expected.length > 0 &&
        expected.every((criterionId) => {
          const entry = byCriterion.get(criterionId);
          return (
            entry?.status === "passed" &&
            entry.validator === "host" &&
            entry.sourceRefs.length > 0 &&
            entry.sourceRefs.every(
              (source) =>
                source.sourceId.length > 0 && source.digest.length > 0,
            )
          );
        });
      return verdict(
        item,
        passed ? "Pass" : "Fail",
        passed
          ? "Every acceptance criterion has host-validated evidence."
          : "Acceptance criteria are missing host-validated evidence.",
        passed ? evidence : undefined,
      );
    }
  }
}

export async function verifyObligations(
  input: VerificationInput,
): Promise<ObligationVerdict[]> {
  const sourceById = new Map(
    input.sourceUnits.map((unit) => [unit.unitId, unit]),
  );
  const outputById = new Map(
    input.outputUnits.map((unit) => [unit.unitId, unit]),
  );
  const verdicts: ObligationVerdict[] = [];
  for (const item of input.obligations) {
    verdicts.push(await verifyOne(item, input, sourceById, outputById));
  }
  return verdicts;
}

export function allMandatoryObligationsPass(
  obligations: PreservationObligation[],
  verdicts: ObligationVerdict[],
): boolean {
  const byId = new Map(verdicts.map((item) => [item.obligationId, item]));
  return obligations
    .filter((item) => item.mandatory)
    .every((item) => byId.get(item.obligationId)?.status === "Pass");
}
