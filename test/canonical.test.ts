import assert from "node:assert/strict";
import test from "node:test";

import {
  ProtocolError,
  canonicalJson,
  keyedArtifactId,
  sha256,
} from "../src/canonical.js";

test("canonicalJson sorts every object level and preserves array order", () => {
  const actual = canonicalJson({
    z: 1,
    a: { y: true, x: "value" },
    array: [3, null, "two"],
  });

  assert.equal(
    actual,
    '{"a":{"x":"value","y":true},"array":[3,null,"two"],"z":1}',
  );
});

test("canonicalJson rejects values that cannot be replayed as JSON", () => {
  assert.throws(
    () => canonicalJson({ value: undefined }),
    (error: unknown) =>
      error instanceof ProtocolError &&
      error.code === "UNSUPPORTED_JSON_VALUE",
  );
  assert.throws(
    () => canonicalJson(Number.NaN),
    (error: unknown) =>
      error instanceof ProtocolError && error.code === "NON_FINITE_NUMBER",
  );
});

test("canonicalJson rejects cycles instead of silently changing them", () => {
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;

  assert.throws(
    () => canonicalJson(cyclic),
    (error: unknown) =>
      error instanceof ProtocolError && error.code === "CYCLIC_JSON_VALUE",
  );
});

test("sha256 uses a stable lowercase digest", () => {
  assert.equal(
    sha256("abc"),
    "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("keyedArtifactId separates deployments with different keys", () => {
  const bytes = new TextEncoder().encode("hello");

  assert.equal(
    keyedArtifactId(new TextEncoder().encode("key-a"), bytes),
    "hmac-sha256:b6ec2a9ba24e5399d6db356e9f0daaaa7955004d51124628165a2146aede2cb8",
  );
  assert.notEqual(
    keyedArtifactId(new TextEncoder().encode("key-a"), bytes),
    keyedArtifactId(new TextEncoder().encode("key-b"), bytes),
  );
});
