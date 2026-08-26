---
source: ".github/workflows/publish.yml"
core_kind: "code_project_core"
file_type: "yml"
tags: [core-file, code-project-core, release]
---
<!-- CORE_FILE_NOTE_V1 -->
# publish.yml

- Source: [[.github/workflows/publish.yml|publish.yml]]
- Purpose: bind a GitHub release tag and channel to package semver, reject all declared or packed runtime dependency forms, inspect and consumer-test one exact tarball, then publish that same file through OIDC with provenance and no long-lived write token.
- External prerequisite: configure `DebtVC2022/vcp-context-projection` and the exact `publish.yml` filename as the package's npm trusted publisher before releasing.
