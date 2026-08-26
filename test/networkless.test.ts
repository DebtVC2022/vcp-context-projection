import assert from "node:assert/strict";
import test from "node:test";

import {
  RELEASE_EXECUTABLE_ROOTS,
  scanNetworkCapabilities,
  type ScannableSource,
} from "../scripts/networkless-scanner.ts";

test("release gate covers every shipped executable source root", () => {
  assert.deepEqual(RELEASE_EXECUTABLE_ROOTS, [
    "src",
    "examples",
    "benchmarks",
  ]);

  const violations = scanNetworkCapabilities(
    [
      {
        path: "examples/entrypoint.ts",
        content: `
          import { pathToFileURL } from "node:url";
          const invokedPath = process.argv[1];
          export const invokedUrl = invokedPath && pathToFileURL(invokedPath);
        `,
      },
    ],
    {},
  );

  assert.deepEqual(violations, []);
});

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

test("scanner fails closed for aliases and computed module-loading bypasses", () => {
  const cases = [
    `const send = fetch; send("https://example.invalid");`,
    `process.getBuiltinModule("node:http").request({});`,
    `process["getBuiltinModule"]("node:https").request({});`,
    `const moduleName = "node:" + "net"; await import(moduleName);`,
    `const load = require; load("node:tls");`,
    `globalThis["fetch"]("https://example.invalid");`,
    `import { execFile } from "node:child_process";`,
    `import { createRequire } from "node:module";`,
    `Reflect.get(globalThis, "fetch")("https://example.invalid");`,
    `const run = (0, eval)("fetch"); run("https://example.invalid");`,
    `const Fn = Function("return fetch"); Fn()();`,
    `const Fn = globalThis["Function"]; Fn("return fetch")()();`,
    `Object.getOwnPropertyDescriptor(globalThis, "fetch")?.value();`,
    `WebAssembly.compile(new Uint8Array());`,
    `const g = globalThis; g.fetch("https://example.invalid");`,
    `const g = global; g["fetch"]("https://example.invalid");`,
    `const Fn = (() => {}).constructor; Fn("return fetch")()();`,
    "const value = `${fetch(\"https://example.invalid\")}`;",
    "const value = `${`${globalThis.fetch(\"https://example.invalid\")}`}`;",
    "const value = `${Function(\"return fetch\")()}`;",
    "const marker = /`/; const value = `${cap[\"f\" + \"etch\"]()}`;",
    "const marker = /[`]/; const value = `${globalThis.fetch()}`;",
    "if (true) /`/.test(\"\"); const value = `${cap[\"f\" + \"etch\"]()}`;",
    "let n = 1; const divisor = 2; n++ / divisor; fetch();",
    "let n = 1; const divisor = 2; n-- / divisor; globalThis.fetch();",
  ];

  for (const [index, content] of cases.entries()) {
    const violations = scanNetworkCapabilities(
      [{ path: "src/adversarial-" + index + ".ts", content }],
      {},
    );
    assert.equal(violations.length > 0, true, content);
  }
});

test("scanner does not confuse a regex backtick with a template delimiter", () => {
  const violations = scanNetworkCapabilities(
    [{ path: "src/regex-only.ts", content: "const marker = /`/;" }],
    {},
  );

  assert.deepEqual(violations, []);
});

test("scanner permits only the audited local Node module allowlist", () => {
  const accepted = scanNetworkCapabilities(
    [
      {
        path: "src/local.ts",
        content: `
          import { createHash } from "node:crypto";
          import { readFile } from "node:fs/promises";
          import { resolve } from "node:path";
          import { DatabaseSync } from "node:sqlite";
          import { local } from "./local-module.js";
        `,
      },
    ],
    {},
  );
  const rejected = scanNetworkCapabilities(
    [{ path: "src/unapproved.ts", content: `import os from "node:os";` }],
    {},
  );

  assert.deepEqual(accepted, []);
  assert.equal(
    rejected.some((item) => item.capability === "unapproved-module"),
    true,
  );
});

test("every npm runtime dependency field fails the zero-network release gate", () => {
  const violations = scanNetworkCapabilities([], {
    dependencies: { undici: "7.0.0" },
    optionalDependencies: { ws: "8.18.0" },
    peerDependencies: { openai: "5.0.0" },
    bundleDependencies: true,
    bundledDependencies: ["vendored-runtime"],
    devDependencies: { typescript: "7.0.2" },
  });

  assert.deepEqual(violations, [
    {
      path: "package.json",
      capability: "runtime-dependency",
      detail: "bundledDependencies:vendored-runtime",
    },
    {
      path: "package.json",
      capability: "runtime-dependency",
      detail: "bundleDependencies:*",
    },
    {
      path: "package.json",
      capability: "runtime-dependency",
      detail: "dependencies:undici@7.0.0",
    },
    {
      path: "package.json",
      capability: "runtime-dependency",
      detail: "optionalDependencies:ws@8.18.0",
    },
    {
      path: "package.json",
      capability: "runtime-dependency",
      detail: "peerDependencies:openai@5.0.0",
    },
  ]);
});
