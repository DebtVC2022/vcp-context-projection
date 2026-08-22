---
source: "schemas/vcp-protocol.schema.json"
core_kind: "code_project_core"
file_type: "json"
generated: "2026-08-22T11:49:12"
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
- Size: 12.57 KB
- Modified: 2026-08-22T11:20:40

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
    "JsonValue": {
      "oneOf": [
        {
          "type": "null"
        },
        {
          "type": "boolean"
        },
        {
          "type": "number"
        },
        {
          "type": "string"
        },
        {
          "type": "array",
          "items": {
            "$ref": "#/$defs/JsonValue"
          }
        },
        {
          "type": "object",
          "additionalProperties": {
            "$ref": "#/$defs/JsonValue"
          }
        }
      ]
    },
    "RiskLevel": {
      "enum": [
        "RAW",
        "R0",
        "R1",
        "R2",
        "R3"
      ]
    },
    "SourceRef": {
      "type": "object",
      "required": [
        "sourceI
```

## Processing notes
- encoding=utf-8-sig
