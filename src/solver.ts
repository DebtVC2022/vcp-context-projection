import { canonicalDigest } from "./canonical.js";
import {
  RISK_RANK,
  type AtomicGroup,
  type CompressionChoice,
  type ProjectionComponent,
  type RiskLevel,
  type TokenBudget,
} from "./protocol.js";

export type SolverErrorCode =
  | "DUPLICATE_ID"
  | "INVALID_BUDGET"
  | "INVALID_COMPONENT"
  | "MISSING_RAW_CHOICE"
  | "UNKNOWN_UNIT";

export class SolverError extends Error {
  readonly code: SolverErrorCode;

  constructor(code: SolverErrorCode, message: string) {
    super(message);
    this.name = "SolverError";
    this.code = code;
  }
}

export interface IndivisibleComponent {
  componentId: string;
  unitIds: string[];
}

export interface SolverOptions {
  excludedCandidateIds?: ReadonlySet<string>;
  maximumRiskByComponent?: Readonly<Record<string, RiskLevel>>;
}

export interface SolvedProjection {
  status: "solved";
  choices: CompressionChoice[];
  tokenCount: number;
  candidateSetDigest: string;
  downgradeTrace: string[];
}

export interface UnavailableProjection {
  status: "unavailable";
  code: "SafeCompactionUnavailable";
  minimumTokenCount: number;
  candidateSetDigest: string;
}

export type SolverResult = SolvedProjection | UnavailableProjection;

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function sortedUnique(values: string[]): string[] {
  return [...new Set(values)].sort(compareText);
}

function sameIds(left: string[], right: string[]): boolean {
  const first = sortedUnique(left);
  const second = sortedUnique(right);
  return (
    first.length === left.length &&
    second.length === right.length &&
    first.length === second.length &&
    first.every((value, index) => value === second[index])
  );
}

export function mergeAtomicGroups(
  unitIds: string[],
  groups: AtomicGroup[],
): IndivisibleComponent[] {
  const uniqueIds = sortedUnique(unitIds);
  if (uniqueIds.length !== unitIds.length) {
    throw new SolverError("DUPLICATE_ID", "Unit IDs must be unique.");
  }
  const known = new Set(uniqueIds);
  const parent = new Map(uniqueIds.map((id) => [id, id]));

  function find(id: string): string {
    const direct = parent.get(id);
    if (direct === undefined) {
      throw new SolverError(
        "UNKNOWN_UNIT",
        "AtomicGroup references unknown unit: " + id,
      );
    }
    if (direct === id) {
      return id;
    }
    const root = find(direct);
    parent.set(id, root);
    return root;
  }

  function union(left: string, right: string): void {
    const first = find(left);
    const second = find(right);
    if (first === second) {
      return;
    }
    const [root, child] = [first, second].sort(compareText);
    if (root !== undefined && child !== undefined) {
      parent.set(child, root);
    }
  }

  const groupIds = new Set<string>();
  for (const group of [...groups].sort((left, right) =>
    compareText(left.groupId, right.groupId),
  )) {
    if (groupIds.has(group.groupId)) {
      throw new SolverError(
        "DUPLICATE_ID",
        "AtomicGroup ID must be unique: " + group.groupId,
      );
    }
    groupIds.add(group.groupId);
    const members = sortedUnique(group.unitIds);
    if (members.length !== group.unitIds.length) {
      throw new SolverError(
        "DUPLICATE_ID",
        "AtomicGroup contains duplicate unit IDs: " + group.groupId,
      );
    }
    for (const id of members) {
      if (!known.has(id)) {
        throw new SolverError(
          "UNKNOWN_UNIT",
          "AtomicGroup references unknown unit: " + id,
        );
      }
    }
    const first = members[0];
    if (first !== undefined) {
      for (const member of members.slice(1)) {
        union(first, member);
      }
    }
  }

  const byRoot = new Map<string, string[]>();
  for (const id of uniqueIds) {
    const root = find(id);
    const members = byRoot.get(root) ?? [];
    members.push(id);
    byRoot.set(root, members);
  }
  return [...byRoot.values()]
    .map((members) => {
      const sorted = members.sort(compareText);
      return {
        componentId: "atomic:" + sorted.join("+"),
        unitIds: sorted,
      };
    })
    .sort((left, right) => compareText(left.componentId, right.componentId));
}

function validateBudget(budget: TokenBudget): void {
  if (!Number.isInteger(budget.hard) || budget.hard < 0) {
    throw new SolverError(
      "INVALID_BUDGET",
      "The hard token budget must be a non-negative integer.",
    );
  }
  if (
    budget.target !== undefined &&
    (!Number.isInteger(budget.target) ||
      budget.target < 0 ||
      budget.target > budget.hard)
  ) {
    throw new SolverError(
      "INVALID_BUDGET",
      "The target token budget must be between zero and the hard budget.",
    );
  }
}

function validateComponents(components: ProjectionComponent[]): void {
  const componentIds = new Set<string>();
  const candidateIds = new Set<string>();
  for (const component of components) {
    if (componentIds.has(component.componentId)) {
      throw new SolverError(
        "DUPLICATE_ID",
        "Component ID must be unique: " + component.componentId,
      );
    }
    componentIds.add(component.componentId);
    if (component.unitIds.length === 0) {
      throw new SolverError(
        "INVALID_COMPONENT",
        "A component must contain at least one source unit.",
      );
    }
    let rawCount = 0;
    for (const candidate of component.choices) {
      if (candidateIds.has(candidate.candidateId)) {
        throw new SolverError(
          "DUPLICATE_ID",
          "Candidate ID must be globally unique: " + candidate.candidateId,
        );
      }
      candidateIds.add(candidate.candidateId);
      if (
        candidate.componentId !== component.componentId ||
        !sameIds(candidate.sourceUnitIds, component.unitIds) ||
        candidate.outputUnits.length === 0 ||
        !Number.isInteger(candidate.tokenCount) ||
        candidate.tokenCount < 0 ||
        !Number.isFinite(candidate.utility) ||
        candidate.attestation.riskLevel !== candidate.riskLevel
      ) {
        throw new SolverError(
          "INVALID_COMPONENT",
          "Candidate does not preserve its component contract: " +
            candidate.candidateId,
        );
      }
      if (candidate.riskLevel === "RAW") {
        rawCount += 1;
      }
    }
    if (rawCount === 0) {
      throw new SolverError(
        "MISSING_RAW_CHOICE",
        "Every component requires a RAW baseline: " + component.componentId,
      );
    }
  }
}

function candidateSetDigest(components: ProjectionComponent[]): string {
  return canonicalDigest(
    [...components]
      .sort((left, right) => compareText(left.componentId, right.componentId))
      .map((component) => ({
        componentId: component.componentId,
        unitIds: [...component.unitIds].sort(compareText),
        choices: [...component.choices]
          .sort((left, right) =>
            compareText(left.candidateId, right.candidateId),
          )
          .map((candidate) => ({
            candidateId: candidate.candidateId,
            outputDigest: canonicalDigest(candidate.outputUnits),
            proofDigest: canonicalDigest(candidate.proofEvidence),
            riskLevel: candidate.riskLevel,
            sourceUnitIds: [...candidate.sourceUnitIds].sort(compareText),
            tokenCount: candidate.tokenCount,
            utility: candidate.utility,
          })),
      })),
  );
}

function compareCandidate(left: CompressionChoice, right: CompressionChoice): number {
  return (
    RISK_RANK[left.riskLevel] - RISK_RANK[right.riskLevel] ||
    right.utility - left.utility ||
    right.tokenCount - left.tokenCount ||
    compareText(left.candidateId, right.candidateId)
  );
}

interface ScoredCombination {
  choices: CompressionChoice[];
  tokenCount: number;
  totalRisk: number;
  maximumRisk: number;
  utility: number;
}

function compareCombination(
  left: ScoredCombination,
  right: ScoredCombination,
): number {
  return (
    left.maximumRisk - right.maximumRisk ||
    left.totalRisk - right.totalRisk ||
    right.utility - left.utility ||
    right.tokenCount - left.tokenCount ||
    compareText(
      left.choices.map((choice) => choice.candidateId).join("\u0000"),
      right.choices.map((choice) => choice.candidateId).join("\u0000"),
    )
  );
}

export function solveProjection(
  components: ProjectionComponent[],
  budget: TokenBudget,
  options: SolverOptions = {},
): SolverResult {
  validateBudget(budget);
  validateComponents(components);
  const digest = candidateSetDigest(components);
  const ordered = [...components].sort((left, right) =>
    compareText(left.componentId, right.componentId),
  );
  const available = ordered.map((component) => {
    const maximum = options.maximumRiskByComponent?.[component.componentId];
    return component.choices
      .filter(
        (choice) =>
          !options.excludedCandidateIds?.has(choice.candidateId) &&
          (maximum === undefined ||
            RISK_RANK[choice.riskLevel] <= RISK_RANK[maximum]),
      )
      .sort(compareCandidate);
  });

  if (available.some((choices) => choices.length === 0)) {
    return {
      status: "unavailable",
      code: "SafeCompactionUnavailable",
      minimumTokenCount: Number.POSITIVE_INFINITY,
      candidateSetDigest: digest,
    };
  }

  const minimumTokenCount = available.reduce(
    (total, choices) =>
      total + Math.min(...choices.map((choice) => choice.tokenCount)),
    0,
  );
  if (minimumTokenCount > budget.hard) {
    return {
      status: "unavailable",
      code: "SafeCompactionUnavailable",
      minimumTokenCount,
      candidateSetDigest: digest,
    };
  }

  let frontier = new Map<string, ScoredCombination>([
    [
      "0:0",
      {
        choices: [],
        tokenCount: 0,
        totalRisk: 0,
        maximumRisk: 0,
        utility: 0,
      },
    ],
  ]);
  for (const choices of available) {
    const next = new Map<string, ScoredCombination>();
    for (const partial of frontier.values()) {
      for (const choice of choices) {
        const tokenCount = partial.tokenCount + choice.tokenCount;
        if (tokenCount > budget.hard) {
          continue;
        }
        const risk = RISK_RANK[choice.riskLevel];
        const scored: ScoredCombination = {
          choices: [...partial.choices, choice],
          tokenCount,
          totalRisk: partial.totalRisk + risk,
          maximumRisk: Math.max(partial.maximumRisk, risk),
          utility: partial.utility + choice.utility,
        };
        const key = tokenCount + ":" + scored.maximumRisk;
        const existing = next.get(key);
        if (
          existing === undefined ||
          compareCombination(scored, existing) < 0
        ) {
          next.set(key, scored);
        }
      }
    }
    frontier = next;
  }
  let best: ScoredCombination | undefined;
  for (const scored of frontier.values()) {
    if (best === undefined || compareCombination(scored, best) < 0) {
      best = scored;
    }
  }
  if (best === undefined) {
    return {
      status: "unavailable",
      code: "SafeCompactionUnavailable",
      minimumTokenCount,
      candidateSetDigest: digest,
    };
  }

  const baseline = new Map(
    ordered.map((component, index) => {
      const raw = (available[index] ?? [])
        .filter((choice) => choice.riskLevel === "RAW")
        .sort(compareCandidate)[0];
      return [component.componentId, raw];
    }),
  );
  const downgradeTrace = best.choices.flatMap((choice) => {
    const raw = baseline.get(choice.componentId);
    return raw === undefined || raw.candidateId === choice.candidateId
      ? []
      : [
          choice.componentId +
            ":" +
            raw.candidateId +
            "->" +
            choice.candidateId +
            ":" +
            raw.riskLevel +
            "->" +
            choice.riskLevel,
        ];
  });

  return {
    status: "solved",
    choices: best.choices,
    tokenCount: best.tokenCount,
    candidateSetDigest: digest,
    downgradeTrace,
  };
}
