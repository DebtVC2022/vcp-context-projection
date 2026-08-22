---
source: "scripts/run-tests.mjs"
core_kind: "code_project_core"
file_type: "mjs"
tags: [core-file, code-project-core, test-runner]
---
<!-- CORE_FILE_NOTE_V1 -->
# run-tests.mjs

- Source: [[scripts/run-tests.mjs|run-tests.mjs]]
- Purpose: compile the strict TypeScript test graph into `.test-dist`, select optional name filters, and run `node:test`.
- Safety boundary: `.test-dist` is the only test output root and is recreated for every run.
- Related: [[test/资料索引|test sources]], [[tsconfig.test.json.core|test TypeScript config]]
