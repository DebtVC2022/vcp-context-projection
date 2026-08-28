## Scope

What problem does this change solve, and what is intentionally out of scope?

## Safety and protocol impact

- Preservation obligations affected:
- Trust, authority, or provenance impact:
- Artifact retention or recovery impact:
- Protocol, Schema, canonical-byte, or replay compatibility impact:
- Side-effect, capability, or external-resource MVCC impact:

## Verification

List the exact commands and results needed to reproduce your verification.

```text
npm run format:check
npm run typecheck
npm test
npm run check:networkless
```

## Checklist

- [ ] The change is scoped and unrelated refactors are excluded.
- [ ] Behavior changes started with a failing test, and the new test now passes.
- [ ] The complete relevant test suite passes locally.
- [ ] I documented user-visible, protocol, or compatibility changes.
- [ ] I disclosed every new runtime dependency and network capability, or confirmed there are none.
- [ ] I did not weaken the code-defined safety kernel through policy or extension configuration.
- [ ] I disclosed borrowed ideas, code, data, and benchmark sources with their licenses.
- [ ] I have authority to contribute this work and will complete the maintainer-provided CLA before merge.
- [ ] I removed secrets, customer data, and confidential material.
- [ ] I agree to follow the repository Code of Conduct.
