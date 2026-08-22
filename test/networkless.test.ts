import assert from "node:assert/strict";
import test from "node:test";

import {
  scanNetworkCapabilities,
  type ScannableSource,
} from "../src/networkless.js";

test("scanner accepts local-only Node capabilities and ignores comments or strings", () => {
  const files: ScannableSource[] = [
    {
      path: "src/local.ts",
      content: `
        import { createHash } from "node:crypto";
        import { readFile } from "node:fs/promises";
        // fetch("https://example.invalid") is intentionally forbidden.
        const documentation = "new WebSocket('wss://example.invalid')";
        export const digest = createHash("sha256");
      `,
    },
  ];

  assert.deepEqual(scanNetworkCapabilities(files, { devDependencies: {} }), []);
});

test("scanner rejects network modules and ambient network APIs", () => {
  const cases = [
    `import { request } from "node:http";`,
    `import https from "node:https";`,
    `const net = require("node:net");`,
    `await import("node:tls");`,
    `fetch("https://example.invalid");`,
    `new WebSocket("wss://example.invalid");`,
    `new EventSource("https://example.invalid/events");`,
  ];

  for (const [index, content] of cases.entries()) {
    const violations = scanNetworkCapabilities(
      [{ path: "src/case-" + index + ".ts", content }],
      {},
    );
    assert.equal(violations.length > 0, true, content);
  }
});

test("runtime dependencies fail the zero-network release gate", () => {
  const violations = scanNetworkCapabilities([], {
    dependencies: { undici: "7.0.0" },
    devDependencies: { typescript: "7.0.2" },
  });

  assert.deepEqual(violations, [
    {
      path: "package.json",
      capability: "runtime-dependency",
      detail: "undici@7.0.0",
    },
  ]);
});
