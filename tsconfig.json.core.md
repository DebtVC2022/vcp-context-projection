---
source: "tsconfig.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-24T14:42:25"
tags:
  - core-file
  - code-project-core
  - json
---
<!-- CORE_FILE_NOTE_V1 -->
# tsconfig.json

- Source file: [[tsconfig.json|tsconfig.json]]
- Folder index: [[资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 621 B
- Modified: 2026-08-24T14:41:47

## Summary
- JSON object with 3 top-level keys.
- Top keys: compilerOptions, include, exclude

## Related files
- [[tsconfig.json.core|tsconfig.json.core.md]] - same folder
- [[tsconfig.test.json.core|tsconfig.test.json]] - same folder
- [[tsconfig.build.json.core|tsconfig.build.json]] - same folder
- [[tsconfig.test.json.core|tsconfig.test.json.core.md]] - same folder
- [[tsconfig.build.json.core|tsconfig.build.json.core.md]] - same folder
- [[CONTRIBUTING|CONTRIBUTING.md]] - same folder
- [[CHANGELOG|CHANGELOG.md]] - same folder
- [[package.json.core|package.json.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/json

## Content preview
```json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": [
      "ES2024"
    ],
    "types": [
      "node"
    ],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "rewriteRelativeImportExtensions": true,
    "rootDir": "."
  },
  "include": [
    "src/**/*.ts",
    "test/**/*.ts",
    "examples/**/*.ts",
    "benchmarks/**/*.ts"
  ],
  "exclude": [
    "dist",
    ".test-dist",
    "node_modules"
  ]
}
```

## Processing notes
- encoding=utf-8-sig
