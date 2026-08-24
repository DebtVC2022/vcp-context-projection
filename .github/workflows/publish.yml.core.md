---
source: ".github/workflows/publish.yml"
core_kind: "code_project_core"
file_type: "yml"
tags: [core-file, code-project-core, release]
---
<!-- CORE_FILE_NOTE_V1 -->
# publish.yml

- Source: [[.github/workflows/publish.yml|publish.yml]]
- Purpose: verify a GitHub release on hosted Node 24 and publish to npm through OIDC trusted publishing with provenance and no long-lived write token.
- External prerequisite: configure `DebtVC2022/vcp-context-projection` and the exact `publish.yml` filename as the package's npm trusted publisher before releasing.
