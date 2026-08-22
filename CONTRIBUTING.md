# Contributing

Thanks for helping improve VCP. Issues, threat-model feedback, test cases, and documentation corrections are welcome.

## Before a code contribution

This project uses dual licensing. Code contributions are merged only after the contributor has completed the Contributor License Agreement supplied by the repository owner. Opening a pull request does not by itself grant the project additional relicensing rights, and maintainers will not merge code while CLA status is unresolved.

Do not submit code copied from incompatible projects, confidential employer material, benchmark data you cannot redistribute, or content produced under terms that prevent the required CLA grant. State the source of substantial borrowed ideas in the pull request.

## Development workflow

```bash
npm ci
npm run format:check
npm run typecheck
npm test
npm run check:networkless
npm run build
npm run example
```

Behavior changes require a failing test first. Keep changes scoped, preserve deterministic canonical output, and do not add runtime dependencies or network capabilities.

## Pull requests

- Explain the safety obligation affected by the change.
- List tests added or updated.
- Identify protocol or canonical-byte compatibility changes.
- Disclose new Artifact retention, privacy, signing, or host-boundary risks.
- Do not weaken code-defined safety fields through PolicyPack configuration.

Protocol-breaking changes require a new protocol version and migration notes.
