---
source: "package.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-26T16:09:16"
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
- Size: 2.03 KB
- Modified: 2026-08-26T16:08:52

## Summary
- JSON object with 18 top-level keys.
- Top keys: name, version, description, type, license, private, engines, main, types, exports, files, publishConfig, scripts, keywords, repository
- Adds the executable `quickstart` script for the verified local demonstration.
- Adds the executable `benchmark` script for strict mechanical accounting.
- Declares the custom license file and public npm publication with provenance.
- Packages the social-preview asset referenced by the English README.

## Related files
- [[package-lock.json.core|package-lock.json]] - same folder
- [[package.json.core|package.json.core.md]] - same folder
- [[package-lock.json.core|package-lock.json.core.md]] - same folder
- [[CHANGELOG|CHANGELOG.md]] - same folder
- [[tsconfig.test.json.core|tsconfig.test.json]] - same folder
- [[README|README.md]] - same folder
- [[LICENSE.core|LICENSE.core.md]] - same folder
- [[tsconfig.json.core|tsconfig.json]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/json

## Content preview
```json
{
  "name": "vcp-context-projection",
  "version": "0.1.1",
  "description": "Proof-checked, non-destructive context projection for tool-using agents.",
  "type": "module",
  "license": "SEE LICENSE IN LICENSE",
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
    "dist/benchmarks",
    "docs/api.md",
    "benchmarks/README.md",
    "assets/social-preview.png",
    "schemas/vcp-protocol.schema.json",
    "README.md",
    "README.zh-CN.md",
    "LICENSE",
    "COMMERCIAL-LICENSE.md",
    "SECURITY.md",
    "CHANGELOG.md"
  ],
  "publishConfig": {
    "access": "public",
    "provenance": true
  },
  "scripts": {
    "build": "node scripts/clean.mjs dist && tsc -p tsconfig.build.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "node scripts/run-tests.mjs",
    "format:check": "node scripts/check-format.mjs",
    "check:networkless": "npm run build --silent && node scripts/check-networkless.mjs",
    "example": "npm run build && node dist/examples/basic.js",
    "quickstart": "npm run build && node dist/examples/quickstart.js",
    "benchmark": "npm run build && node dist/benchmarks/coding-agent.js",
    "prepare": "npm run build",
    "prepack": "npm run build"
  },
  "keyw
```

## Processing notes
- encoding=utf-8-sig
