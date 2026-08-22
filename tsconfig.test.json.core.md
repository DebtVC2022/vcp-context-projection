---
source: "tsconfig.test.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - json
---
<!-- CORE_FILE_NOTE_V1 -->
# tsconfig.test.json

- Source file: [[tsconfig.test.json|tsconfig.test.json]]
- Folder index: [[资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 250 B
- Modified: 2026-08-22T09:29:50

## Summary
- JSON object with 4 top-level keys.
- Top keys: extends, compilerOptions, include, exclude

## Related files
- [[tsconfig.test.json.core|tsconfig.test.json.core.md]] - same folder
- [[tsconfig.json.core|tsconfig.json]] - same folder
- [[tsconfig.json.core|tsconfig.json.core.md]] - same folder
- [[tsconfig.build.json.core|tsconfig.build.json]] - same folder
- [[tsconfig.build.json.core|tsconfig.build.json.core.md]] - same folder
- [[CONTRIBUTING|CONTRIBUTING.md]] - same folder
- [[package.json.core|package.json]] - same folder
- [[CHANGELOG|CHANGELOG.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/json

## Content preview
```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": ".test-dist",
    "declaration": false,
    "sourceMap": true
  },
  "include": [
    "src/**/*.ts",
    "test/**/*.ts"
  ],
  "exclude": [
    "dist",
    ".test-dist",
    "node_modules",
    "examples"
  ]
}
```

## Processing notes
- encoding=utf-8-sig
