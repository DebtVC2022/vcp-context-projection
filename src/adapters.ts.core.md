---
source: "src/adapters.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# adapters.ts

- Source file: [[src/adapters.ts|adapters.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 3.21 KB
- Modified: 2026-08-22T10:08:11

## Summary
- TS sample: 128 lines, 3290 chars.
- Opening: import type {
- Keywords: string, candidate, export, candidateId, provenance, interface, queryId, payload, const, JsonValue

## Related files
- [[src/adapters.ts.core|adapters.ts.core.md]] - same folder
- [[src/audit.ts.core|audit.ts.core.md]] - same folder
- [[src/state.ts.core|state.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder
- [[src/audit.ts.core|audit.ts]] - same folder
- [[src/state.ts.core|state.ts]] - same folder
- [[src/artifacts.ts.core|artifacts.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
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
  readonly a
```

## Processing notes
- encoding=utf-8-sig
