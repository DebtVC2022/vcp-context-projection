# VCP Context Projection SDK

[![CI](https://github.com/DebtVC2022/vcp-context-projection/actions/workflows/ci.yml/badge.svg)](https://github.com/DebtVC2022/vcp-context-projection/actions/workflows/ci.yml)

English | [简体中文](./README.zh-CN.md)

> **Source-available license:** this repository is not OSI open source. PolyForm Noncommercial 1.0.0 covers permitted noncommercial use. Commercial evaluation, production use, and commercial distribution require a separate written license.

![VCP — Verifiable Context Projection. Reversible context compaction for coding agents.](./assets/social-preview.png)

Verifiable, reversible context compaction for coding agents — without rewriting user instructions or losing provenance.

Long coding sessions accumulate repeated diagnostics, tool logs, unresolved alternatives, and large attachments. Removing the wrong text can silently change the task. VCP treats compaction as a fail-closed transaction: preserve authoritative units, project replaceable material, prove the preservation obligations, and commit an envelope, manifest, and safety case together.

VCP is an in-process TypeScript/Node.js SDK. It has no runtime dependencies, built-in model client, retrieval backend, telemetry, or network capability.

## Five-minute proof

Run the real projection path locally:

```bash
git clone https://github.com/DebtVC2022/vcp-context-projection.git
cd vcp-context-projection
npm ci
npm run quickstart
```

The command uses an ephemeral, explicitly non-production trust fixture. These invariant fields are verified by the test suite:

```json
{
  "status": "committed",
  "scope": "non_production_demo",
  "directivePreserved": true,
  "artifactRecovered": true,
  "bindingsVerified": true,
  "finalVerdict": "commit_allowed",
  "inputTokens": 3104,
  "outputTokens": 46,
  "artifactCount": 1
}
```

The run keeps the user directive byte-for-byte, writes a repeated compiler log to an Artifact before committing its reference, restores the original bytes, and verifies that the final artifacts remain cryptographically bound. Run-specific SHA-256 digests are also printed. The displayed token values use the demo's deterministic `ceil(UTF-16 code units / 4)` estimator, not a provider tokenizer.

The npm trusted-publishing workflow is included, but the first registry publication is still pending. Until then, install the repository source directly:

```bash
npm install github:DebtVC2022/vcp-context-projection
```

## What is different

| Approach | Primary benefit | What VCP adds |
|---|---|---|
| Sliding-window truncation | Simple, predictable size | Mandatory units and unresolved conflicts cannot disappear silently |
| Generated summaries | High compression potential | Summaries stay non-authoritative unless facts retain verifiable source links |
| Retrieval-only memory | Recovers selected material later | Retrieved material re-enters through the safety kernel and final context is replayable |
| Prompt-only instructions | Easy to prototype | Preservation is enforced by deterministic code and proof obligations, not model self-report |

VCP does not claim that these approaches are universally unsafe or that it replaces them. It provides a transaction and evidence layer for deployments where silent semantic loss is unacceptable.

## Current mechanical benchmark

```bash
npm run benchmark
```

The deterministic synthetic coding-agent fixture charges the projected result, compression execution, retrieval, full Artifact restoration, and serialized manifest/safety-case verification:

| Measurement | Tokens |
|---|---:|
| Raw payload baseline | 21,202 |
| Complete projected cost | 16,638 |
| Net saved | 4,564 |
| Net savings | 21.53% |

This is `mechanical_only`; model quality is `not_evaluated`. The single fixture does not meet or certify the project's 30% median commercial hypothesis. See the [method, fixture, and complete output](./benchmarks/README.md).

## Commit boundary

```mermaid
flowchart LR
  A["History + MVCC facts + TokenBudget"] --> B["ContextUnit + AtomicGroup"]
  B --> C["Frozen candidate set"]
  C --> D["Deterministic constraint solver"]
  D --> E["Code-defined safety kernel"]
  E -->|"all mandatory obligations pass"| F["ContextEnvelope + CompactionManifest + ProjectionSafetyCase"]
  E -->|"failure"| G["same-risk alternative or downgrade toward RAW"]
  G --> D
  D -->|"no safe combination"| H["SafeCompactionUnavailable"]
```

The host retains original history. VCP emits a non-destructive projection for a specific model dispatch and keeps the evidence needed to reproduce why that projection was allowed.

## Included in v0.1

- Deterministic canonical JSON, SHA-256 binding, and deployment-keyed Artifact IDs.
- Independent `ArtifactStore` implementations for memory and local content-addressed storage.
- RAW identity, provenance-sensitive R0 exact deduplication, reversible R1 Artifact offload, and exact-source R2 span extraction.
- Constraint-first deterministic budget solving with fail-closed fallback.
- Atomic `ContextEnvelope`, mandatory `CompactionManifest`, and `ProjectionSafetyCase` output.
- In-process MVCC `StateStore` implementations for memory and SQLite.
- Declarative, multi-root Ed25519 `PolicyPack` authorization that cannot weaken the code-defined safety kernel.
- Local tamper-evident audit chains and separate quality/efficiency certification APIs.
- Dispatch, response-segment, capability, external-resource MVCC, parallel-scope, and side-effect reconciliation receipts.
- Host-injected model and retrieval adapter interfaces with no SDK networking.

## Good fit

- Coding agents whose user instructions must remain exact.
- Long-running, tool-using workflows with repeated logs and recoverable attachments.
- Local or zero-egress deployments that need provenance and auditability.
- Hosts that can supply model, storage, retrieval, and action adapters explicitly.

## Not yet a fit

- Applications seeking a hosted agent service or built-in model/retrieval calls.
- Cross-process distributed coordination; v0.1 shared state is process-local.
- Workloads that require an included generative-summary operator; v0.1 intentionally ships no R3 implementation.
- Teams that cannot accept the noncommercial source license or obtain a commercial agreement.

## Developer commands

Requires Node.js 24 or later.

```bash
npm ci
npm run format:check
npm run typecheck
npm test
npm run check:networkless
npm run quickstart
npm run benchmark
npm pack --dry-run
```

The lower-level end-to-end example is [`examples/basic.ts`](https://github.com/DebtVC2022/vcp-context-projection/blob/main/examples/basic.ts). The public API and trust boundaries are documented in [`docs/api.md`](./docs/api.md).

## Documentation

- [Protocol and data model](https://github.com/DebtVC2022/vcp-context-projection/blob/main/03-协议与数据模型.md)
- [Safety case and operators](https://github.com/DebtVC2022/vcp-context-projection/blob/main/04-投影安全案例与算子.md)
- [Multi-agent state and side-effect boundary](https://github.com/DebtVC2022/vcp-context-projection/blob/main/05-多Agent状态与副作用边界.md)
- [Certification and evaluation](https://github.com/DebtVC2022/vcp-context-projection/blob/main/06-认证与评测.md)
- [Acceptance criteria and test matrix](https://github.com/DebtVC2022/vcp-context-projection/blob/main/10-验收标准与测试矩阵.md)
- [JSON Schema](./schemas/vcp-protocol.schema.json)

## Security, contribution, and licensing

- Report vulnerabilities through the private channel described in [SECURITY.md](./SECURITY.md).
- Read [CONTRIBUTING.md](https://github.com/DebtVC2022/vcp-context-projection/blob/main/CONTRIBUTING.md) before opening code contributions; a completed CLA is required before merge.
- Noncommercial source terms are in [LICENSE](./LICENSE).
- Commercial evaluation and licensing boundaries are summarized in [COMMERCIAL-LICENSE.md](./COMMERCIAL-LICENSE.md).

Issues with reproducible coding-agent traces, integrations, threat-model findings, and benchmark fixtures are especially useful.
