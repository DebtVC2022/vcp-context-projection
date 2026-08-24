import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  canonicalDigest,
  identityChoice,
  offloadArtifact,
  verifyProjectionBindings,
  type ContextUnit,
} from "../src/index.js";
import { createDemoAuthorization } from "./support/demo-authorization.js";

export interface QuickstartReport {
  status: "committed";
  scope: "non_production_demo";
  directivePreserved: boolean;
  artifactRecovered: boolean;
  bindingsVerified: boolean;
  finalVerdict: "commit_allowed";
  inputTokens: number;
  outputTokens: number;
  artifactCount: number;
  envelopeDigest: string;
  manifestDigest: string;
}

const countTokens = (text: string): number => Math.ceil(text.length / 4);

function provenance(sourceId: string, text: string) {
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
  const text = unit.payload["text"];
  return typeof text === "string" ? text : undefined;
}

export async function runQuickstart(): Promise<QuickstartReport> {
  const directiveText =
    "Keep this user instruction exactly as written and never hide failures.";
  const buildLogText = [
    "src/cache.ts(42,11): error TS2322: Type 'string' is not assignable to type 'number'.",
    "src/worker.ts(18,5): error TS18048: 'job' is possibly 'undefined'.",
  ]
    .flatMap((line) => Array.from({ length: 80 }, () => line))
    .join("\n");
  const directive: ContextUnit = {
    unitId: "quickstart-directive",
    kind: "directive",
    authority: "user",
    trust: "trusted",
    provenance: provenance("quickstart:user", directiveText),
    payload: { text: directiveText },
    originalText: directiveText,
    zone: "stable",
  };
  const buildLog: ContextUnit = {
    unitId: "quickstart-build-log",
    kind: "evidence",
    authority: "evidence",
    trust: "trusted",
    provenance: provenance("quickstart:build-log", buildLogText),
    payload: { text: buildLogText },
    zone: "working",
  };
  const artifacts = new MemoryArtifactStore(
    new TextEncoder().encode("vcp-quickstart-local-deployment-key"),
  );
  const directiveRaw = identityChoice(
    "quickstart-directive-component",
    [directive],
    countTokens,
  );
  const logRaw = identityChoice(
    "quickstart-log-component",
    [buildLog],
    countTokens,
  );
  const logOffload = await offloadArtifact(
    "quickstart-log-component",
    buildLog,
    artifacts,
    countTokens,
  );
  const authorization = createDemoAuthorization();
  const claims = authorizationClaims(authorization);
  const result = await new ProjectionTransaction().run({
    transactionId: "quickstart-transaction",
    snapshotHash: canonicalDigest("quickstart-snapshot-v1"),
    policyHash: claims.policyHash,
    combinationHash: claims.combinationHash,
    units: [directive, buildLog],
    components: [
      {
        componentId: "quickstart-directive-component",
        unitIds: [directive.unitId],
        choices: [directiveRaw],
      },
      {
        componentId: "quickstart-log-component",
        unitIds: [buildLog.unitId],
        choices: [logRaw, logOffload],
      },
    ],
    atomicGroups: [],
    dependencies: [],
    tokenBudget: {
      hard: directiveRaw.tokenCount + logOffload.tokenCount,
    },
    inputTokens: directiveRaw.tokenCount + logRaw.tokenCount,
    executionTokens: 0,
    artifactStore: artifacts,
    knownCriticalExtensions: [],
    authorization,
  });

  if (result.status !== "committed") {
    throw new Error(result.code + ": " + result.reason);
  }

  const artifactRef = result.envelope.artifactRefs[0];
  const recovered =
    artifactRef === undefined ? undefined : await artifacts.get(artifactRef);
  const committedDirective = result.envelope.stable.find(
    (unit) => unit.unitId === directive.unitId,
  );
  if (result.safetyCase.finalVerdict !== "commit_allowed") {
    throw new Error("Committed projection did not carry a commit verdict.");
  }

  return {
    status: result.status,
    scope: "non_production_demo",
    directivePreserved:
      committedDirective?.originalText === directiveText &&
      payloadText(committedDirective) === directiveText,
    artifactRecovered:
      recovered !== undefined &&
      new TextDecoder().decode(recovered) === buildLogText,
    bindingsVerified: verifyProjectionBindings(result),
    finalVerdict: result.safetyCase.finalVerdict,
    inputTokens: result.envelope.tokenAccounting.inputTokens,
    outputTokens: result.envelope.tokenAccounting.outputTokens,
    artifactCount: result.envelope.artifactRefs.length,
    envelopeDigest: result.manifest.envelopeDigest,
    manifestDigest: result.safetyCase.manifestDigest,
  };
}

const invokedPath = process.argv[1];
if (
  invokedPath !== undefined &&
  import.meta.url === pathToFileURL(resolve(invokedPath)).href
) {
  console.log(JSON.stringify(await runQuickstart(), null, 2));
}
