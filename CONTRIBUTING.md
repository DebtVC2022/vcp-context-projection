# Contributing

Thanks for helping improve VCP. Reproducible defects, coding-Agent integration cases, threat-model findings, redistributable benchmark fixtures, tests, and documentation corrections are welcome.

All participation follows the [Code of Conduct](./CODE_OF_CONDUCT.md). Never put vulnerabilities, secrets, customer data, personal data, or confidential code in a public issue or pull request; use [SECURITY.md](./SECURITY.md) for security reports.

## Choose the right contribution path

- Use the bug form for a minimal reproduction and exact projection evidence.
- Use the integration form for a concrete host, adapter boundary, and acceptance criteria.
- Use the benchmark form only when all fixtures and results can be redistributed.
- Use a pull request for an agreed, testable change with a narrow scope.

The public direction and current non-goals are in [ROADMAP.md](./ROADMAP.md).

## Before a code contribution

This project uses dual licensing. Code contributions are merged only after the contributor has completed the Contributor License Agreement supplied by the repository owner. Opening a pull request does not by itself grant the project additional relicensing rights, and maintainers will not merge code while CLA status is unresolved.

Do not submit code copied from incompatible projects, confidential employer material, benchmark data you cannot redistribute, or content produced under terms that prevent the required CLA grant. State the source and license of substantial borrowed ideas, code, data, or generated assets in the pull request.

## Development workflow

Requires Node.js 24 or later.

```bash
npm ci
npm run format:check
npm run typecheck
npm test
npm run check:networkless
npm run build
npm run quickstart
npm run benchmark
npm pack --dry-run
```

Behavior changes require a failing test first. Keep changes scoped, preserve deterministic canonical output, and do not add runtime dependencies or network capabilities without an explicit design decision and updated threat boundary.

## Pull requests

- Explain the safety obligation affected by the change.
- List tests added or updated and provide exact verification commands.
- Identify protocol, Schema, or canonical-byte compatibility changes.
- Disclose new Artifact retention, privacy, signing, adapter, or host-boundary risks.
- Disclose runtime dependencies and network capabilities, including those used only by examples or tooling.
- Do not weaken code-defined safety fields through PolicyPack configuration.

Protocol-breaking changes require a new protocol version and migration notes. A model's self-evaluation cannot raise evidence grade, and an efficiency result cannot be presented as certified without a valid quality certificate for the same frozen combination.
