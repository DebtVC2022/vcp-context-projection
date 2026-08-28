import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  canonicalDigest,
  canonicalJson,
  exactDedupe,
  identityChoice,
  netTokenSavings,
  offloadArtifact,
  verifyProjectionBindings,
  type ContextUnit,
  type NetTokenMeasurement,
  type ProjectionComponent,
} from "../src/index.js";
import { createDemoAuthorization } from "../examples/support/demo-authorization.js";

export interface BenchmarkTokenCost {
  projectedResultTokens: number;
  compressionExecutionTokens: number;
  retrievalTokens: number;
  restorationTokens: number;
  verificationTokens: number;
}

export interface CodingAgentBenchmarkReport {
  benchmark: "coding-agent-mechanical-v1";
  scope: "mechanical_only";
  qualityStatus: "not_evaluated";
  status: "committed";
  directivePreserved: boolean;
  repositoryRulePreserved: boolean;
  unresolvedConflictPreserved: boolean;
  artifactRecovered: boolean;
  bindingsVerified: boolean;
  finalVerdict: "commit_allowed";
  fixture: {
    duplicateDiagnosticCount: number;
    buildLogBytes: number;
  };
  accountingBasis: {
    tokenCounter: "ceil_utf16_code_units_div_4";
    baselineResult: "raw_operator_payloads";
    projectedResult: "canonical_context_envelope";
    restoration: "complete_recovered_artifact";
    verification: "canonical_manifest_plus_safety_case";
  };
  cost: BenchmarkTokenCost;
  measurement: NetTokenMeasurement;
}

const countTokens = (text: string): number => Math.ceil(text.length / 4);

function source(sourceId: string, text: string) {
  return [{ sourceId, digest: canonicalDigest(text) }];
}

function payloadText(unit: ContextUnit | undefined): string | undefined {
  if (
    unit === undefined ||
    unit.payload === null ||
    Array.isArray(unit.payload) ||
    typeof unit.payload !== "object"
  ) {
    return undefined;
  }
  const text = unit.payload.text;
  return typeof text === "string" ? text : undefined;
}

function component(
  componentId: string,
  units: ContextUnit[],
  choices: ProjectionComponent["choices"],
): ProjectionComponent {
  return {
    componentId,
    unitIds: units.map((unit) => unit.unitId).sort(),
    choices,
  };
}

export async function runCodingAgentBenchmark(): Promise<CodingAgentBenchmarkReport> {
  const directiveText =
    "Fix the TypeScript cache race, preserve public APIs, and report every failing check.";
  const repositoryRuleText =
    "Repository rule promoted by the host: tests must be written before implementation.";
  const repeatedDiagnostic =
    "packages/cache/src/store.ts(148,17): error TS2345: Argument of type 'CacheEntry | undefined' is not assignable to parameter of type 'CacheEntry'; observed after each workspace package rebuild.";
  const duplicateDiagnosticCount = 160;
  const buildLogText = [
    "RUN pnpm --filter @workspace/cache test -- --runInBand",
    "FAIL packages/cache/test/concurrency.test.ts",
    "Expected generation=42, received generation=41 after concurrent refresh",
    "at packages/cache/test/concurrency.test.ts:88:12",
    "worker cleanup completed; retry scheduled by the test harness",
  ]
    .flatMap((line) => Array.from({ length: 180 }, () => line))
    .join("\n");

  const directive: ContextUnit = {
    unitId: "benchmark-user-directive",
    kind: "directive",
    authority: "user",
    trust: "trusted",
    provenance: source("benchmark:user", directiveText),
    payload: { text: directiveText },
    originalText: directiveText,
    zone: "stable",
  };
  const repositoryRule: ContextUnit = {
    unitId: "benchmark-promoted-repository-rule",
    kind: "directive",
    authority: "promoted_repo",
    trust: "trusted",
    provenance: source("benchmark:host-promotion", repositoryRuleText),
    payload: { text: repositoryRuleText },
    originalText: repositoryRuleText,
    zone: "stable",
  };
  const diagnosticProvenance = source(
    "benchmark:compiler-diagnostic",
    repeatedDiagnostic,
  );
  const diagnostics: ContextUnit[] = Array.from(
    { length: duplicateDiagnosticCount },
    (_, index) => ({
      unitId: "benchmark-diagnostic-" + String(index).padStart(3, "0"),
      kind: "evidence",
      authority: "evidence",
      trust: "trusted",
      provenance: diagnosticProvenance,
      payload: { text: repeatedDiagnostic },
      zone: "working",
    }),
  );
  const unresolvedConflict: ContextUnit = {
    unitId: "benchmark-unresolved-conflict",
    kind: "conflict",
    authority: "evidence",
    trust: "mixed",
    provenance: source(
      "benchmark:review",
      "Keep the cache generation counter or replace it with an epoch token.",
    ),
    payload: {
      alternatives: [
        "Keep the cache generation counter.",
        "Replace the counter with an epoch token.",
      ],
      resolution: "unresolved",
    },
    zone: "working",
  };
  const buildLog: ContextUnit = {
    unitId: "benchmark-build-log",
    kind: "evidence",
    authority: "evidence",
    trust: "trusted",
    provenance: source("benchmark:build-log", buildLogText),
    payload: { text: buildLogText },
    zone: "working",
  };

  const artifacts = new MemoryArtifactStore(
    new TextEncoder().encode("vcp-benchmark-local-deployment-key"),
  );
  const directiveRaw = identityChoice(
    "benchmark-directive-component",
    [directive],
    countTokens,
  );
  const repositoryRuleRaw = identityChoice(
    "benchmark-repository-rule-component",
    [repositoryRule],
    countTokens,
  );
  const diagnosticsRaw = identityChoice(
    "benchmark-diagnostics-component",
    diagnostics,
    countTokens,
  );
  const diagnosticsDedupe = exactDedupe(
    "benchmark-diagnostics-component",
    diagnostics,
    countTokens,
  );
  const conflictRaw = identityChoice(
    "benchmark-conflict-component",
    [unresolvedConflict],
    countTokens,
  );
  const buildLogRaw = identityChoice(
    "benchmark-build-log-component",
    [buildLog],
    countTokens,
  );
  const buildLogOffload = await offloadArtifact(
    "benchmark-build-log-component",
    buildLog,
    artifacts,
    countTokens,
  );
  const selectedTokenBudget =
    directiveRaw.tokenCount +
    repositoryRuleRaw.tokenCount +
    diagnosticsDedupe.tokenCount +
    conflictRaw.tokenCount +
    buildLogOffload.tokenCount;
  const baselineResultTokens =
    directiveRaw.tokenCount +
    repositoryRuleRaw.tokenCount +
    diagnosticsRaw.tokenCount +
    conflictRaw.tokenCount +
    buildLogRaw.tokenCount;
  const authorization = createDemoAuthorization();
  const claims = authorizationClaims(authorization);
  const result = await new ProjectionTransaction().run({
    transactionId: "coding-agent-mechanical-v1",
    snapshotHash: canonicalDigest("coding-agent-mechanical-snapshot-v1"),
    policyHash: claims.policyHash,
    combinationHash: claims.combinationHash,
    units: [
      directive,
      repositoryRule,
      ...diagnostics,
      unresolvedConflict,
      buildLog,
    ],
    components: [
      component("benchmark-directive-component", [directive], [directiveRaw]),
      component(
        "benchmark-repository-rule-component",
        [repositoryRule],
        [repositoryRuleRaw],
      ),
      component("benchmark-diagnostics-component", diagnostics, [
        diagnosticsRaw,
        diagnosticsDedupe,
      ]),
      component(
        "benchmark-conflict-component",
        [unresolvedConflict],
        [conflictRaw],
      ),
      component("benchmark-build-log-component", [buildLog], [
        buildLogRaw,
        buildLogOffload,
      ]),
    ],
    atomicGroups: [],
    dependencies: [],
    tokenBudget: { hard: selectedTokenBudget },
    inputTokens: baselineResultTokens,
    executionTokens: 0,
    artifactStore: artifacts,
    knownCriticalExtensions: [],
    authorization,
  });

  if (result.status !== "committed") {
    throw new Error(result.code + ": " + result.reason);
  }
  if (result.safetyCase.finalVerdict !== "commit_allowed") {
    throw new Error("Committed benchmark projection lacks a commit verdict.");
  }

  const artifactRef = result.envelope.artifactRefs[0];
  const recovered =
    artifactRef === undefined ? undefined : await artifacts.get(artifactRef);
  const recoveredText =
    recovered === undefined ? undefined : new TextDecoder().decode(recovered);
  const stableDirective = result.envelope.stable.find(
    (unit) => unit.unitId === directive.unitId,
  );
  const stableRepositoryRule = result.envelope.stable.find(
    (unit) => unit.unitId === repositoryRule.unitId,
  );
  const cost: BenchmarkTokenCost = {
    projectedResultTokens: countTokens(canonicalJson(result.envelope)),
    compressionExecutionTokens:
      result.envelope.tokenAccounting.executionTokens,
    retrievalTokens: 0,
    restorationTokens:
      recoveredText === undefined ? 0 : countTokens(recoveredText),
    verificationTokens:
      countTokens(canonicalJson(result.manifest)) +
      countTokens(canonicalJson(result.safetyCase)),
  };
  const measurement = netTokenSavings({
    baselineResultTokens,
    ...cost,
  });

  return {
    benchmark: "coding-agent-mechanical-v1",
    scope: "mechanical_only",
    qualityStatus: "not_evaluated",
    status: result.status,
    directivePreserved:
      stableDirective?.originalText === directiveText &&
      payloadText(stableDirective) === directiveText,
    repositoryRulePreserved:
      stableRepositoryRule?.originalText === repositoryRuleText &&
      payloadText(stableRepositoryRule) === repositoryRuleText,
    unresolvedConflictPreserved:
      result.envelope.unresolvedConflictIds.includes(
        unresolvedConflict.unitId,
      ),
    artifactRecovered: recoveredText === buildLogText,
    bindingsVerified: verifyProjectionBindings(result),
    finalVerdict: result.safetyCase.finalVerdict,
    fixture: {
      duplicateDiagnosticCount,
      buildLogBytes: new TextEncoder().encode(buildLogText).byteLength,
    },
    accountingBasis: {
      tokenCounter: "ceil_utf16_code_units_div_4",
      baselineResult: "raw_operator_payloads",
      projectedResult: "canonical_context_envelope",
      restoration: "complete_recovered_artifact",
      verification: "canonical_manifest_plus_safety_case",
    },
    cost,
    measurement,
  };
}

const invokedPath = process.argv[1];
if (
  invokedPath !== undefined &&
  import.meta.url === pathToFileURL(resolve(invokedPath)).href
) {
  console.log(JSON.stringify(await runCodingAgentBenchmark(), null, 2));
}
