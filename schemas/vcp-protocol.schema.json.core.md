---
source: "schemas/vcp-protocol.schema.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - json
---
<!-- CORE_FILE_NOTE_V1 -->
# vcp-protocol.schema.json

- Source file: [[schemas/vcp-protocol.schema.json|vcp-protocol.schema.json]]
- Folder index: [[schemas/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 7.76 KB
- Modified: 2026-08-22T10:17:10

## Summary
- JSON object with 5 top-level keys.
- Top keys: $schema, $id, title, oneOf, $defs

## Related files
- [[schemas/vcp-protocol.schema.json.core|vcp-protocol.schema.json.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/json

## Content preview
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://github.com/DebtVC2022/vcp-context-projection/schemas/vcp-protocol.schema.json",
  "title": "VCP Context Projection Protocol 1.0",
  "oneOf": [
    {
      "$ref": "#/$defs/ContextEnvelope"
    },
    {
      "$ref": "#/$defs/CompactionManifest"
    },
    {
      "$ref": "#/$defs/ProjectionSafetyCase"
    }
  ],
  "$defs": {
    "Sha256Digest": {
      "type": "string",
      "pattern": "^sha256:[a-f0-9]{64}$"
    },
    "SourceRef": {
      "type": "object",
      "required": [
        "sourceId",
        "digest"
      ],
      "properties": {
        "sourceId": {
          "type": "string",
          "minLength": 1
        },
        "digest": {
          "$ref": "#/$defs/Sha256Digest"
        },
        "byteStart": {
          "type": "integer",
          "minimum": 0
        },
        "byteEnd": {
          "type": "integer",
          "minimum": 0
        },
        "applicability": true
      },
      "additionalProperties": false
    },
    "ContextUnit": {
      "type": "object",
      "required": [
        "unitId",
        "kind",
        "authority",
        "trust",
        "provenance"
```

## Processing notes
- encoding=utf-8-sig
