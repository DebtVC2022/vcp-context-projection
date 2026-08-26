---
title: "VCP Adoption Readiness Design"
version: "1.0"
status: "approved-for-execution"
updated: "2026-08-24"
doc_role: "design-spec"
doc_confidentiality: "public"
tags:
  - topic/vcp
  - growth/adoption-readiness
---

# VCP Adoption Readiness Design

## Goal

Turn the published v0.1.0 repository into a developer-facing release that an English-speaking TypeScript developer can understand, run and evaluate in five minutes, while preserving VCP's fail-closed security and source-available licensing boundaries.

## Scope

- English becomes the default README; the existing Chinese material remains available through `README.zh-CN.md`.
- A repository Quickstart runs locally without network access and demonstrates exact directive retention, reversible Artifact offload, a committed safety case and deterministic replay bindings.
- A reproducible coding-Agent benchmark reports mechanical projection behavior and complete token-cost accounting. It must explicitly avoid claiming model-task non-inferiority or the unverified 30% commercial hypothesis.
- npm package metadata and a GitHub Actions trusted-publishing workflow are prepared for a public package with provenance.
- GitHub community files, Roadmap, Discussions and a project social-preview asset are added.
- Repository-facing claims remain factual: 96 pre-existing automated tests at the start of this phase, zero runtime dependencies, SDK zero-network gate, source-available PolyForm Noncommercial licensing.

## Non-goals

- No license change.
- No patent or FTO work.
- No built-in network, model, vector database or telemetry client.
- No synthetic certificate may be represented as production quality certification.
- No benchmark may claim task quality preservation without paired real-model evidence.
- No broad framework integration is added in this phase; the first external adapter follows after the launch-readiness baseline.

## Developer Journey

1. A visitor understands the failure mode—unsafe context compaction can silently lose directives or provenance—from the first screen.
2. The visitor sees the distinct promise: VCP is reversible, provenance-preserving and fail-closed.
3. The visitor runs one command and receives a committed envelope, manifest, safety verdict and successful Artifact recovery.
4. The visitor reads an honest benchmark that separates mechanical safety evidence from unverified model quality.
5. The visitor can ask a question, request an integration, submit a benchmark case or report a bug through structured GitHub entry points.

## Technical Design

### Demonstration boundary

The Quickstart uses a clearly named `createDemoAuthorization()` helper under `examples/support/`. It creates ephemeral local trust roots and a synthetic certified-quality fixture solely to exercise the protocol. The helper is never exported from `src/index.ts`, never described as a deployable certificate, and carries an explicit non-production label in code and output.

`runQuickstart()` returns structured data so a behavior test can verify directive preservation, Artifact byte recovery, projection binding validity and token reduction. Direct CLI execution prints the same report as deterministic JSON.

### Benchmark boundary

The benchmark runs realistic, local coding-Agent context fixtures through built-in mechanical operators. It reports input tokens, the complete canonical `ContextEnvelope`, compression execution tokens, retrieval/restoration/verification overhead, total projected cost, net saved tokens and net savings ratio. Verification overhead includes the serialized manifest and safety case so protocol metadata is not omitted from the measurement.

The benchmark output labels its result `mechanical_only` and its quality status `not_evaluated`. A positive token result is not promoted as a certified efficiency level.

### Publication boundary

The npm workflow uses GitHub-hosted runners, OIDC `id-token: write`, Node 24 and npm trusted publishing. The first registry publication remains blocked until the owner authenticates or configures the package publisher. No long-lived npm token is committed.

### Visual boundary

The social-preview image is a project-bound PNG with a wide GitHub-safe composition. Generated artwork may provide the background motif, but exact VCP text must be verified visually before upload. The image contains no unverified percentage claim and no OpenAI, Anthropic or other third-party branding.

## Acceptance Criteria

- `npm run quickstart` exits 0 and reports exact directive retention, one recovered Artifact and valid projection bindings.
- A test observed RED before implementation catches any loss of directive text, Artifact bytes or binding validity.
- `npm run benchmark` exits 0 and emits complete non-negative token-cost fields with `qualityStatus: "not_evaluated"`.
- The default README is English, links to Chinese, contains a runnable five-minute path and states the non-OSI license boundary above the fold.
- The package dry run contains both README languages, examples, benchmark documentation, API docs and Schema, but excludes development-only scanner/parser code and runtime dependencies.
- GitHub community profile includes contribution, conduct, issue and PR entry points.
- The preview PNG is under 1 MB, at least 640×320 and visually legible at card scale.
- Existing local gates and all new tests pass; the SDK networkless gate remains green.
