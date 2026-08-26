---
title: "VCP Adoption Readiness Implementation Plan"
version: "1.0"
status: "approved-for-execution"
updated: "2026-08-24"
doc_role: "implementation-plan"
doc_confidentiality: "public"
tags:
  - topic/vcp
  - delivery/implementation-plan
  - growth/adoption-readiness
---

# VCP Adoption Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make VCP understandable, runnable and measurable by an English-speaking TypeScript developer in five minutes, then prepare its GitHub and npm adoption surfaces.

**Architecture:** Demonstration-only trust bootstrapping remains isolated under `examples/support` and is not exported by the runtime SDK. Quickstart and benchmark code exercise the real public projection path and produce structured, testable reports. Repository copy, community metadata, trusted publishing and visual assets wrap the existing fail-closed SDK without changing its security kernel.

**Tech Stack:** Node.js 24, TypeScript 7, `node:test`, GitHub Actions, npm trusted publishing, GitHub CLI, built-in image generation.

**Spec:** `../specs/2026-08-24-adoption-readiness-design.md`

## Global Constraints

- The SDK retains zero runtime dependencies and zero built-in network capability.
- User directive text is never rewritten or hidden.
- Demo authorization is explicitly non-production and is not exported from `src/index.ts`.
- Benchmark claims are mechanical only; model task quality remains `not_evaluated`.
- All compression overhead used by the demonstration is included in net-token measurements.
- The default license remains PolyForm Noncommercial 1.0.0 and is described as source-available, not OSI open source.
- No npm credential or private key is committed.
- Production code follows a witnessed RED → GREEN test cycle.

---

## File Structure

- `examples/support/demo-authorization.ts`: explicit non-production authorization fixture used only by examples.
- `examples/quickstart.ts`: structured five-minute local demonstration.
- `benchmarks/coding-agent.ts`: reproducible coding-Agent mechanical benchmark.
- `test/examples.test.ts`: Quickstart behavior tests.
- `test/benchmark.test.ts`: benchmark accounting and claim-boundary tests.
- `README.md`: English developer entry point.
- `README.zh-CN.md`: Chinese developer entry point.
- `benchmarks/README.md`: benchmark method, limitations and latest reproducible output.
- `.github/workflows/publish.yml`: OIDC npm trusted-publishing workflow.
- `.github/ISSUE_TEMPLATE/*.yml`: structured bug, integration and benchmark intake.
- `.github/PULL_REQUEST_TEMPLATE.md`: contribution verification checklist.
- `CODE_OF_CONDUCT.md`: community conduct entry point.
- `ROADMAP.md`: public delivery sequence and non-goals.
- `assets/social-preview.png`: GitHub link-card artwork.

### Task 1: Quickstart on the real projection path

**Files:**
- Create: `examples/support/demo-authorization.ts`
- Create: `examples/quickstart.ts`
- Create: `test/examples.test.ts`
- Modify: `tsconfig.test.json`
- Modify: `package.json`

**Interfaces:**
- Produces: `createDemoAuthorization(): ProjectionAuthorization`
- Produces: `runQuickstart(): Promise<QuickstartReport>`
- `QuickstartReport` includes `status`, `directivePreserved`, `artifactRecovered`, `bindingsVerified`, `inputTokens`, `outputTokens`, `artifactCount`, and `scope: "non_production_demo"`.

- [x] **Step 1: Write the failing Quickstart behavior test**

```ts
test("quickstart preserves the directive and recovers the build log", async () => {
  const report = await runQuickstart();
  assert.equal(report.status, "committed");
  assert.equal(report.directivePreserved, true);
  assert.equal(report.artifactRecovered, true);
  assert.equal(report.bindingsVerified, true);
  assert.equal(report.artifactCount, 1);
  assert.ok(report.outputTokens < report.inputTokens);
  assert.equal(report.scope, "non_production_demo");
});
```

- [x] **Step 2: Run RED**

Run: `npm test -- examples`

Expected: TypeScript compilation fails because `examples/quickstart.ts` does not exist.

- [x] **Step 3: Implement the isolated demonstration authority**

Move the existing example-only key, PolicyPack, combination and synthetic quality fixture into `createDemoAuthorization()`. Use ephemeral Ed25519 roots and the literal quality reason `Synthetic demo fixture; not production certification.` Do not add any export from `src/index.ts`.

- [x] **Step 4: Implement the Quickstart report**

`runQuickstart()` constructs one exact user directive and one realistic compiler log, selects RAW plus R1 Artifact offload candidates, commits through `ProjectionTransaction`, recovers the Artifact bytes and verifies `verifyProjectionBindings(result)`. Direct execution prints the returned object as JSON.

- [x] **Step 5: Run GREEN**

Run: `npm test -- examples && npm run quickstart`

Expected: the test passes and the command emits a committed non-production report.

### Task 2: Coding-Agent mechanical benchmark

**Files:**
- Create: `benchmarks/coding-agent.ts`
- Create: `benchmarks/README.md`
- Create: `test/benchmark.test.ts`
- Modify: `tsconfig.json`
- Modify: `tsconfig.build.json`
- Modify: `tsconfig.test.json`
- Modify: `package.json`

**Interfaces:**
- Produces: `runCodingAgentBenchmark(): Promise<CodingAgentBenchmarkReport>`
- The report includes `scope: "mechanical_only"`, `qualityStatus: "not_evaluated"`, projection verdicts, recovery checks and a complete `NetTokenMeasurement`.

- [x] **Step 1: Write the failing benchmark contract test**

```ts
test("benchmark counts verification overhead without claiming quality", async () => {
  const report = await runCodingAgentBenchmark();
  assert.equal(report.scope, "mechanical_only");
  assert.equal(report.qualityStatus, "not_evaluated");
  assert.equal(report.accountingBasis.projectedResult, "canonical_context_envelope");
  assert.equal(report.directivePreserved, true);
  assert.equal(report.artifactRecovered, true);
  assert.ok(report.cost.verificationTokens > 0);
  assert.equal(
    report.measurement.totalProjectedCostTokens,
    report.cost.projectedResultTokens +
      report.cost.compressionExecutionTokens +
      report.cost.retrievalTokens +
      report.cost.restorationTokens +
      report.cost.verificationTokens,
  );
});
```

- [x] **Step 2: Run RED**

Run: `npm test -- benchmark`

Expected: compilation fails because the benchmark module does not exist.

- [x] **Step 3: Implement the benchmark**

Use a coding-Agent trace containing an exact task directive, repository rule, repeated diagnostic evidence, unresolved implementation alternatives and a large build log. Use real R0 and R1 operators. Count the complete canonical `ContextEnvelope` as projected result, the serialized manifest and safety case as verification tokens, Artifact restoration bytes as restoration tokens, and call `netTokenSavings()` with every field populated.

- [x] **Step 4: Run GREEN and capture reproducible output**

Run: `npm test -- benchmark && npm run benchmark`

Expected: tests pass and JSON output explicitly separates mechanical evidence from model quality.

- [x] **Step 5: Document the method**

Write `benchmarks/README.md` with fixture description, token-counter limitation, exact command, field definitions, current output, and the statement that the 30% target is not certified by this benchmark.

### Task 3: English entry point and npm release surface

**Files:**
- Create: `README.zh-CN.md`
- Create: `.github/workflows/publish.yml`
- Modify: `README.md`
- Modify: `.github/workflows/ci.yml`
- Modify: `package.json`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Produces: `npm run quickstart`, `npm run benchmark`, and an OIDC release workflow.

- [x] **Step 1: Preserve the current Chinese entry point**

Copy the existing Chinese README content into `README.zh-CN.md`, update its language switch and replace the incomplete integration snippet with the executable Quickstart command.

- [x] **Step 2: Write the English README**

Lead with the user failure mode, VCP's reversible/fail-closed distinction, verified facts, language switch and Quickstart. Add a fair comparison table, benchmark limitation, architecture diagram, use/non-use cases, package/license warning and contribution paths.

- [x] **Step 3: Harden npm metadata**

Set `license` to `SEE LICENSE IN LICENSE`, add `publishConfig.access = "public"`, include both READMEs and benchmark docs in the package, and add `quickstart` and `benchmark` scripts. Retain zero `dependencies`.

- [x] **Step 4: Add trusted publishing and update CI actions**

Create a release-triggered workflow using GitHub-hosted Ubuntu, Node 24, `contents: read`, `id-token: write`, full release gates and `npm publish`. Update checkout/setup-node actions to the current Node-24 runtime major used by official npm documentation.

- [x] **Step 5: Verify the release surface**

Run: `npm run format:check && npm run typecheck && npm pack --dry-run --json`

Expected: both READMEs and benchmark documentation are packed, all scripts resolve, and no runtime dependency is introduced.

### Task 4: Community intake and public Roadmap

**Files:**
- Create: `.github/ISSUE_TEMPLATE/bug_report.yml`
- Create: `.github/ISSUE_TEMPLATE/integration_request.yml`
- Create: `.github/ISSUE_TEMPLATE/benchmark_case.yml`
- Create: `.github/ISSUE_TEMPLATE/config.yml`
- Create: `.github/PULL_REQUEST_TEMPLATE.md`
- Create: `CODE_OF_CONDUCT.md`
- Create: `ROADMAP.md`
- Modify: `CONTRIBUTING.md`

- [x] **Step 1: Add structured Issue forms**

Require reproduction evidence for bugs, host/framework and trust-boundary details for integrations, and baseline/projected artifacts plus acceptance criteria for benchmark submissions. Blank issues remain disabled; security reports link to `SECURITY.md`.

- [x] **Step 2: Add the PR checklist**

Require scope, tests, safety-boundary impact, network/runtime-dependency declaration, documentation, license/CLA acknowledgement and reproducible verification commands.

- [x] **Step 3: Add Roadmap and conduct boundary**

Publish launch-readiness, first integration and real quality-benchmark milestones. State non-goals and avoid delivery dates or unverified performance promises. Add a concise Contributor Covenant-compatible conduct file and contact path.

- [x] **Step 4: Validate GitHub YAML and links**

Parse every YAML file, verify Markdown link targets, and run `git diff --check`.

### Task 5: Social-preview asset

**Files:**
- Create: `assets/social-preview.png`
- Modify: `README.md`

- [x] **Step 1: Generate the visual source**

Use built-in image generation for a restrained dark technical background showing a protected context stream, immutable evidence blocks and a reversible projection path. No third-party logos, no percentage claims and no generated text.

- [x] **Step 2: Add deterministic copy and size the card**

Create a 1280×640 PNG under 1 MB with exact text `VCP` and `Verifiable Context Projection`, plus the subtitle `Reversible context compaction for coding agents`.

- [x] **Step 3: Inspect and validate**

Verify exact text, contrast, card-scale legibility, dimensions, file size and absence of unintended marks. Link the image from the README and retain it in the repository.

### Task 6: Obsidian synchronization and release gates

**Files:**
- Modify: `资料索引.md`
- Modify: `核心文件索引.md`
- Create or refresh: generated `.core.md` sidecars for new non-Markdown/code/config files
- Modify: nearest folder `资料索引.md` files

- [x] **Step 1: Refresh project graph support**

Run the Obsidian core-note refresh against the isolated project root, then preserve curated indexes while adding Quickstart, benchmark, Roadmap, community and social-preview navigation.

- [x] **Step 2: Run full local verification**

Run: `npm ci && npm run format:check && npm run typecheck && npm test && npm audit --audit-level=moderate && npm run check:networkless && npm run build && npm run quickstart && npm run benchmark && npm pack --dry-run --json`

Expected: every command exits 0, all tests pass, audit reports zero vulnerabilities and the runtime package remains networkless.

- [x] **Step 3: Validate graph and Git state**

Run project-level Obsidian validation, strict UTF-8 checks, Markdown link checks, `git diff --check`, staged-scope review and `git status --short`.

### Task 7: External GitHub and npm activation

**Files:** none unless verification identifies a release defect.

- [ ] **Step 1: Enable GitHub Discussions**

Use the repository API and verify the readback is `hasDiscussionsEnabled: true`.

- [ ] **Step 2: Upload the social preview**

Use an authenticated GitHub settings session, upload `assets/social-preview.png`, and visually read back the configured card.

- [ ] **Step 3: Prepare public profile changes**

Inspect current pinned repositories. Do not overwrite an existing bio, homepage or pinned item without approving the exact public copy and displacement with the owner.

- [ ] **Step 4: Publish npm when credentials are available**

Confirm the package name again, require an authenticated owner session for the first publication, publish only the verified tarball, and read back version, license, repository and provenance. If authentication is absent, report this single external blocker without weakening the workflow.

- [ ] **Step 5: Publish repository changes after authorization**

Review the exact diff and commits, then push the feature branch and create at most one draft PR against `main`. Do not merge or retag v0.1.0 without separate authorization.
