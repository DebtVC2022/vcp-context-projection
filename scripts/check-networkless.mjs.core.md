---
source: "scripts/check-networkless.mjs"
core_kind: "code_project_core"
file_type: "mjs"
tags: [core-file, code-project-core, security-gate]
---
<!-- CORE_FILE_NOTE_V1 -->
# check-networkless.mjs

- Source: [[scripts/check-networkless.mjs|check-networkless.mjs]]
- Purpose: scan every shipped executable TypeScript root (`src`, `examples`, and `benchmarks`) plus package metadata for forbidden network capabilities or runtime dependencies.
- Related: [[scripts/networkless-scanner.ts.core|dev-only AST scanner]], [[SECURITY|security policy]]
