# Security Policy

## Supported versions

Security fixes are provided for the latest released minor version. Pre-release branches are not supported deployments.

## Reporting a vulnerability

Use the repository's private **Report a vulnerability** channel under GitHub Security Advisories. Do not publish exploit details, secrets, customer data, or zero-day information in a public issue.

If private vulnerability reporting is temporarily unavailable, open a public issue containing only a request for private contact and no vulnerability details.

## Security boundary

VCP v0.1 is a process-local SDK with no runtime dependencies and no built-in network client. Release checks use an audited local-module allowlist and reject network modules, ambient network APIs, dynamic/computed module loading, child processes, and runtime dependencies in the SDK package.

This claim is limited to the SDK boundary. A deployment may supply model, retrieval, state, Artifact, or action adapters with their own network behavior. Deployment-level zero egress must be enforced and tested by the host.

The local audit chain detects modification, deletion, or reordering only when its checkpoint remains trustworthy. It does not protect against a malicious host, compromised process, compromised operating system, stolen signing keys, or replacement of both the log and trusted checkpoint.

## Safe maintenance

Commercial entitlement changes may disable new commercial capabilities, but must never weaken safety validation or make previously stored data unrecoverable. Artifact deletion remains a host-authorized operation outside the SDK.
