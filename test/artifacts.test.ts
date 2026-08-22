import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  ArtifactError,
  LocalCasArtifactStore,
  MemoryArtifactStore,
  type MemoryArtifactBacking,
} from "../src/artifacts.js";

const encoder = new TextEncoder();

test("MemoryArtifactStore round-trips bytes and returns defensive copies", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const input = encoder.encode("critical build log");

  const ref = await store.put(input, {
    mediaType: "text/plain",
    view: "raw",
  });
  input[0] = 0;
  const restored = await store.get(ref);
  restored[1] = 0;

  assert.equal(
    new TextDecoder().decode(await store.get(ref)),
    "critical build log",
  );
  assert.equal((await store.stat(ref)).exists, true);
});

test("Artifact IDs are deployment-keyed while storage digests remain portable", async () => {
  const bytes = encoder.encode("same artifact");
  const first = new MemoryArtifactStore(encoder.encode("deployment-a"));
  const second = new MemoryArtifactStore(encoder.encode("deployment-b"));

  const firstRef = await first.put(bytes, { mediaType: "text/plain" });
  const secondRef = await second.put(bytes, { mediaType: "text/plain" });

  assert.notEqual(firstRef.artifactId, secondRef.artifactId);
  assert.equal(firstRef.storageDigest, secondRef.storageDigest);
});

test("MemoryArtifactStore detects backing storage tampering", async () => {
  const backing: MemoryArtifactBacking = { objects: new Map() };
  const store = new MemoryArtifactStore(
    encoder.encode("deployment-key"),
    backing,
  );
  const ref = await store.put(encoder.encode("trusted"), {
    mediaType: "text/plain",
  });
  backing.objects.set(ref.artifactId, encoder.encode("tampered"));

  await assert.rejects(
    store.get(ref),
    (error: unknown) =>
      error instanceof ArtifactError && error.code === "INTEGRITY_MISMATCH",
  );
});

test("MemoryArtifactStore lists only unreferenced artifacts without a lease", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const candidate = await store.put(encoder.encode("candidate"), {
    mediaType: "text/plain",
  });
  const referenced = await store.put(encoder.encode("referenced"), {
    mediaType: "text/plain",
  });
  const leased = await store.put(encoder.encode("leased"), {
    mediaType: "text/plain",
    retentionLease: "lease-1",
  });
  const versionLeased = await store.put(encoder.encode("version-leased"), {
    mediaType: "text/plain",
    versionLease: "snapshot-7",
  });
  await store.markReferenced(referenced, true);

  assert.deepEqual(
    (await store.listGcCandidates()).map((ref) => ref.artifactId),
    [candidate.artifactId],
  );
  assert.equal((await store.stat(leased)).exists, true);
  assert.equal((await store.stat(versionLeased)).exists, true);
});

test("LocalCasArtifactStore writes once, deduplicates, and detects file tampering", async () => {
  const root = await mkdtemp(join(tmpdir(), "vcp-cas-"));
  try {
    const store = new LocalCasArtifactStore(
      root,
      encoder.encode("deployment-key"),
    );
    const bytes = encoder.encode("immutable source");

    const first = await store.put(bytes, { mediaType: "text/plain" });
    const second = await store.put(bytes, { mediaType: "text/plain" });

    assert.deepEqual(first, second);
    assert.deepEqual(
      [...(await readFile(first.storeLocator))],
      [...bytes],
    );

    await writeFile(first.storeLocator, encoder.encode("modified"));
    await assert.rejects(
      store.get(first),
      (error: unknown) =>
        error instanceof ArtifactError && error.code === "INTEGRITY_MISMATCH",
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Artifact stores fail closed for a missing object", async () => {
  const backing: MemoryArtifactBacking = { objects: new Map() };
  const store = new MemoryArtifactStore(
    encoder.encode("deployment-key"),
    backing,
  );
  const ref = await store.put(encoder.encode("temporary"), {
    mediaType: "text/plain",
  });
  backing.objects.delete(ref.artifactId);

  await assert.rejects(
    store.get(ref),
    (error: unknown) =>
      error instanceof ArtifactError && error.code === "ARTIFACT_NOT_FOUND",
  );
});
