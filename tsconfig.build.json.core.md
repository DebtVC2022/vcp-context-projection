---
source: "tsconfig.build.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-24T14:42:25"
tags:
  - core-file
  - code-project-core
  - json
---
<!-- CORE_FILE_NOTE_V1 -->
# tsconfig.build.json

- Source file: [[tsconfig.build.json|tsconfig.build.json]]
- Folder index: [[资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 293 B
- Modified: 2026-08-24T14:41:47

## Summary
- JSON object with 4 top-level keys.
- Top keys: extends, compilerOptions, include, exclude

## Related files
- [[tsconfig.build.json.core|tsconfig.build.json.core.md]] - same folder
- [[tsconfig.json.core|tsconfig.json]] - same folder
- [[tsconfig.json.core|tsconfig.json.core.md]] - same folder
- [[tsconfig.test.json.core|tsconfig.test.json]] - same folder
- [[CONTRIBUTING|CONTRIBUTING.md]] - same folder
- [[tsconfig.test.json.core|tsconfig.test.json.core.md]] - same folder
- [[CHANGELOG|CHANGELOG.md]] - same folder
- [[package.json.core|package.json.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/json

## Content preview
```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "dist",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": [
    "src/**/*.ts",
    "examples/**/*.ts",
    "benchmarks/**/*.ts"
  ],
  "exclude": [
    "test",
    "dist",
    ".test-dist",
    "node_modules"
  ]
}
```

## Processing notes
- encoding=utf-8-sig
