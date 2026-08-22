---
source: "package.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - json
---
<!-- CORE_FILE_NOTE_V1 -->
# package.json

- Source file: [[package.json|package.json]]
- Folder index: [[资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 1.63 KB
- Modified: 2026-08-22T10:14:10

## Summary
- JSON object with 17 top-level keys.
- Top keys: name, version, description, type, license, private, engines, main, types, exports, files, scripts, keywords, repository, bugs

## Related files
- [[package-lock.json.core|package-lock.json]] - same folder
- [[package.json.core|package.json.core.md]] - same folder
- [[package-lock.json.core|package-lock.json.core.md]] - same folder
- [[CHANGELOG|CHANGELOG.md]] - same folder
- [[tsconfig.test.json.core|tsconfig.test.json]] - same folder
- [[README|README.md]] - same folder
- [[tsconfig.json.core|tsconfig.json]] - same folder
- [[05-多Agent状态与副作用边界|05-多Agent状态与副作用边界.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/json

## Content preview
```json
{
  "name": "vcp-context-projection",
  "version": "0.1.0",
  "description": "Proof-checked, non-destructive context projection for tool-using agents.",
  "type": "module",
  "license": "LicenseRef-PolyForm-Noncommercial-1.0.0",
  "private": false,
  "engines": {
    "node": ">=24"
  },
  "main": "./dist/src/index.js",
  "types": "./dist/src/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/src/index.d.ts",
      "import": "./dist/src/index.js"
    },
    "./schema": "./schemas/vcp-protocol.schema.json"
  },
  "files": [
    "dist/src",
    "dist/examples",
    "docs/api.md",
    "schemas",
    "README.md",
    "LICENSE",
    "COMMERCIAL-LICENSE.md",
    "SECURITY.md",
    "CHANGELOG.md"
  ],
  "scripts": {
    "build": "node scripts/clean.mjs dist && tsc -p tsconfig.build.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "node scripts/run-tests.mjs",
    "format:check": "node scripts/check-format.mjs",
    "check:networkless": "npm run build --silent && node scripts/check-networkless.mjs",
    "example": "npm run build && node dist/examples/basic.js",
    "prepare": "npm run build",
    "prepack": "npm run build"
  },
  "keywords": [
    "agent",
```

## Processing notes
- encoding=utf-8-sig
