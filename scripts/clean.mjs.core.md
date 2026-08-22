---
source: "scripts/clean.mjs"
core_kind: "code_project_core"
file_type: "mjs"
tags: [core-file, code-project-core, build-safety]
---
<!-- CORE_FILE_NOTE_V1 -->
# clean.mjs

- Source: [[scripts/clean.mjs|clean.mjs]]
- Purpose: remove only the explicitly allowlisted `dist` or `.test-dist` build roots.
- Safety boundary: rejects paths with separators and all names outside the fixed allowlist.
