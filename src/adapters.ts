import type {
  ContextUnit,
  JsonValue,
  SourceRef,
} from "./protocol.js";

export interface RetrievalQuery {
  queryId: string;
  taskId: string;
  text: string;
  maximumItems: number;
}

export interface RetrievalCandidate {
  candidateId: string;
  authority: "evidence" | "inference";
  payload: JsonValue;
  provenance: SourceRef[];
}

export interface RetrievalAdapter {
  readonly adapterId: string;
  readonly adapterVersion: string;
  retrieve(query: RetrievalQuery): Promise<RetrievalCandidate[]>;
}

export const BUILT_IN_RETRIEVAL_ADAPTERS = [] as const;

export interface RetrievalInferenceHint {
  candidateId: string;
  queryId: string;
  payload: JsonValue;
  provenance: SourceRef[];
}

export interface IngestedRetrieval {
  contextUnits: ContextUnit[];
  inferenceHints: RetrievalInferenceHint[];
}

export type ModelRole =
  | "candidate_generator"
  | "main_agent"
  | "planner"
  | "validator";

export interface ModelCapabilityProfile {
  profileId: string;
  modelId: string;
  role: ModelRole;
  contextWindowTokens: number;
  supportsStructuredOutput: boolean;
  supportsToolCalls: boolean;
  profileHash: string;
}

export interface ModelDispatchAdapter {
  readonly adapterId: string;
  readonly adapterVersion: string;
  dispatch(profile: ModelCapabilityProfile, request: JsonValue): Promise<JsonValue>;
}

export class AdapterBoundaryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdapterBoundaryError";
  }
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function validateCandidate(candidate: RetrievalCandidate): void {
  if (
    candidate.candidateId.length === 0 ||
    candidate.provenance.length === 0 ||
    candidate.provenance.some(
      (source) => source.sourceId.length === 0 || source.digest.length === 0,
    )
  ) {
    throw new AdapterBoundaryError(
      "Retrieval candidates require an ID and verifiable provenance.",
    );
  }
}

export function ingestRetrievalCandidates(
  queryId: string,
  candidates: RetrievalCandidate[],
): IngestedRetrieval {
  if (queryId.length === 0) {
    throw new AdapterBoundaryError("Retrieval query ID cannot be empty.");
  }
  const ids = new Set<string>();
  const contextUnits: ContextUnit[] = [];
  const inferenceHints: RetrievalInferenceHint[] = [];
  for (const candidate of [...candidates].sort((left, right) =>
    compareText(left.candidateId, right.candidateId),
  )) {
    validateCandidate(candidate);
    if (ids.has(candidate.candidateId)) {
      throw new AdapterBoundaryError(
        "Retrieval candidate IDs must be unique within a query.",
      );
    }
    ids.add(candidate.candidateId);
    if (candidate.authority === "inference") {
      inferenceHints.push({
        candidateId: candidate.candidateId,
        queryId,
        payload: candidate.payload,
        provenance: candidate.provenance,
      });
      continue;
    }
    contextUnits.push({
      unitId: "retrieval:" + queryId + ":" + candidate.candidateId,
      kind: "evidence",
      authority: "evidence",
      trust: "untrusted",
      provenance: candidate.provenance,
      payload: candidate.payload,
      zone: "working",
    });
  }
  return { contextUnits, inferenceHints };
}
