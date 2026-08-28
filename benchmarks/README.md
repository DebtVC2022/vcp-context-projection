# Coding-agent mechanical benchmark

This benchmark exercises VCP's deterministic projection mechanics on a synthetic coding-agent trace. It does not run an agent model and does not measure task success, answer quality, or non-inferiority.

## Run it

```bash
npm ci
npm run benchmark
```

The command builds the SDK and prints a JSON report. The fixture and token counter are implemented in [`coding-agent.ts`](https://github.com/DebtVC2022/vcp-context-projection/blob/main/benchmarks/coding-agent.ts), so the result can be reproduced without network access.

## Fixture

`coding-agent-mechanical-v1` contains:

- one user directive whose text must remain exact;
- one repository rule explicitly promoted by the host;
- 160 identical TypeScript diagnostics that are eligible for exact R0 deduplication;
- one unresolved implementation conflict that must stay visible; and
- one 50,939-byte test log that is moved to an R1 Artifact and then fully restored.

The fixture is synthetic. Its repetition rate is designed to expose accounting behavior, not to represent a population of real repositories.

## Accounting method

The benchmark uses the deterministic approximation `ceil(UTF-16 code units / 4)`. It is not a provider tokenizer, so absolute token values should not be compared with a model invoice.

Raw operator payload rendering is the baseline. This intentionally omits deployment-specific raw-envelope metadata, which makes the reported saving conservative. The projected total includes every field accepted by `netTokenSavings()`:

| Field | What is charged |
|---|---|
| `projectedResultTokens` | Canonical serialization of the complete formal `ContextEnvelope`, including unit, provenance and Artifact-reference metadata |
| `compressionExecutionTokens` | Model-token cost of compression; zero here because all operators are local and deterministic |
| `retrievalTokens` | Retrieval cost; zero because the fixture performs no retrieval |
| `restorationTokens` | The complete recovered Artifact text |
| `verificationTokens` | Canonical JSON for the mandatory manifest and safety case |

Artifact restoration is deliberately charged even though recovery is performed for benchmark verification. This is a conservative result for a path that needs the entire log again.

## Current reproducible output

Observed on Node.js 24.18.0 with the repository at this revision:

```json
{
  "benchmark": "coding-agent-mechanical-v1",
  "scope": "mechanical_only",
  "qualityStatus": "not_evaluated",
  "status": "committed",
  "directivePreserved": true,
  "repositoryRulePreserved": true,
  "unresolvedConflictPreserved": true,
  "artifactRecovered": true,
  "bindingsVerified": true,
  "finalVerdict": "commit_allowed",
  "fixture": {
    "duplicateDiagnosticCount": 160,
    "buildLogBytes": 50939
  },
  "accountingBasis": {
    "tokenCounter": "ceil_utf16_code_units_div_4",
    "baselineResult": "raw_operator_payloads",
    "projectedResult": "canonical_context_envelope",
    "restoration": "complete_recovered_artifact",
    "verification": "canonical_manifest_plus_safety_case"
  },
  "cost": {
    "projectedResultTokens": 852,
    "compressionExecutionTokens": 0,
    "retrievalTokens": 0,
    "restorationTokens": 12735,
    "verificationTokens": 3051
  },
  "measurement": {
    "baselineResultTokens": 21202,
    "totalProjectedCostTokens": 16638,
    "netSavedTokens": 4564,
    "netSavingsRatio": 0.21526271106499387
  }
}
```

This is a 21.53% mechanical net reduction for this fixture. The project's 30% median net-savings target is not met by this single run and is not certified by this benchmark. Efficiency publication remains separate from the required quality certificate.
