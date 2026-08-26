---
source: "test/release-workflow.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-26T16:09:16"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# release-workflow.test.ts

- Source file: [[test/release-workflow.test.ts|release-workflow.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 0.99 KB
- Modified: 2026-08-26T16:25:54

## Summary
- Requires the npm release workflow to bind GitHub release metadata to the package version and channel.
- Requires a real tarball, a packed-consumer import check, and publication of that same inspected file.
- Requires explicit optional, peer and packed bundled-dependency checks.
- Rejects a return to bare `npm publish` from the mutable checkout.

## Related files
- [[.github/workflows/publish.yml.core|publish.yml]] - protected workflow
- [[package.json.core|package.json]] - version and publication metadata

## Graph tags
- #core-file/code-project-core
- #file-type/ts
