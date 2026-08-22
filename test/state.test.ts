import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import { canonicalDigest } from "../src/canonical.js";
import {
  MemoryStateStore,
  SqliteStateStore,
  StateCoordinator,
  type FactMutation,
  type StateStore,
} from "../src/state.js";

function mutation(
  eventId: string,
  key: string,
  value: string,
  baseVersion: number,
): FactMutation {
  return {
    eventId,
    key,
    value,
    baseVersion,
    sourceRefs: [
      {
        sourceId: "event-source-" + eventId,
        digest: canonicalDigest(eventId),
      },
    ],
  };
}

async function commit(
  store: StateStore,
  ...mutations: FactMutation[]
) {
  return new StateCoordinator(store).commit(mutations);
}

test("current-version writes create immutable versioned snapshots", async () => {
  const store = new MemoryStateStore();
  const result = await commit(store, mutation("event-1", "branch", "main", 0));

  assert.equal(result.status, "committed");
  assert.equal(result.snapshot.version, 1);
  assert.equal(result.snapshot.facts.branch?.value, "main");
  assert.deepEqual(result.snapshot.appliedEventIds, ["event-1"]);

  result.snapshot.facts.branch!.value = "tampered";
  result.snapshot.appliedEventIds.push("fake-event");
  const persisted = await store.readSnapshot();
  assert.equal(persisted.facts.branch?.value, "main");
  assert.deepEqual(persisted.appliedEventIds, ["event-1"]);
  assert.equal((await store.readSnapshot(0)).facts.branch, undefined);
});

test("replaying an applied event is idempotent and does not advance MVCC", async () => {
  const store = new MemoryStateStore();
  const event = mutation("event-1", "branch", "main", 0);
  await commit(store, event);

  const replay = await commit(store, event);

  assert.equal(replay.status, "idempotent");
  assert.equal(replay.snapshot.version, 1);
});

test("reusing an event ID with different content is rejected as a collision", async () => {
  const store = new MemoryStateStore();
  await commit(store, mutation("event-1", "branch", "main", 0));

  const collision = await commit(
    store,
    mutation("event-1", "branch", "release", 0),
  );

  assert.deepEqual(collision, {
    status: "rejected",
    code: "EVENT_ID_COLLISION",
    eventId: "event-1",
  });
  assert.equal((await store.readSnapshot()).facts.branch?.value, "main");
});

test("a stale non-overlapping write is safely rebased", async () => {
  const store = new MemoryStateStore();
  await commit(store, mutation("event-a", "branch", "main", 0));

  const stale = await commit(
    store,
    mutation("event-b", "language", "TypeScript", 0),
  );

  assert.equal(stale.status, "committed");
  assert.equal(stale.snapshot.version, 2);
  assert.equal(stale.snapshot.facts.branch?.value, "main");
  assert.equal(stale.snapshot.facts.language?.value, "TypeScript");
});

test("a stale write equal to current state is accepted as provably safe", async () => {
  const store = new MemoryStateStore();
  await commit(store, mutation("event-a", "branch", "main", 0));

  const stale = await commit(store, mutation("event-b", "branch", "main", 0));

  assert.equal(stale.status, "committed");
  assert.equal(stale.snapshot.version, 2);
  assert.deepEqual(stale.snapshot.appliedEventIds, ["event-a", "event-b"]);
});

test("a stale overlapping write remains a first-class conflict", async () => {
  const store = new MemoryStateStore();
  await commit(store, mutation("event-a", "branch", "main", 0));

  const stale = await commit(
    store,
    mutation("event-b", "branch", "release", 0),
  );

  assert.equal(stale.status, "conflict");
  assert.equal(stale.currentVersion, 1);
  assert.deepEqual(stale.conflictKeys, ["branch"]);
  assert.equal(stale.conflicts[0]?.current?.value, "main");
  assert.equal(stale.conflicts[0]?.proposed.value, "release");
  assert.equal(stale.conflicts[0]?.proposed.sourceRefs.length, 1);
  assert.equal((await store.readSnapshot()).facts.branch?.value, "main");
});

test("SQLite snapshots survive close and reopen", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "vcp-state-"));
  const path = join(root, "state.sqlite");
  const first = new SqliteStateStore(path);
  await commit(first, mutation("event-1", "branch", "main", 0));
  first.close();

  const second = new SqliteStateStore(path);
  t.after(async () => {
    second.close();
    await rm(root, { recursive: true, force: true });
  });
  const snapshot = await second.readSnapshot();

  assert.equal(snapshot.version, 1);
  assert.equal(snapshot.facts.branch?.value, "main");
  assert.deepEqual(snapshot.appliedEventIds, ["event-1"]);
});

test("Artifact references must be durable before state CAS", async () => {
  const artifactStore = new MemoryArtifactStore(
    new TextEncoder().encode("deployment-key"),
  );
  const ref = await artifactStore.put(new TextEncoder().encode("large log"), {
    mediaType: "text/plain",
  });
  const stateStore = new MemoryStateStore();
  const event: FactMutation = {
    ...mutation("event-1", "log", "stored", 0),
    artifactRef: ref,
  };

  const missingStore = await new StateCoordinator(stateStore).commit([event]);
  assert.deepEqual(missingStore, {
    status: "rejected",
    code: "ARTIFACT_NOT_DURABLE",
    eventId: "event-1",
  });
  assert.equal((await stateStore.readSnapshot()).version, 0);

  const committed = await new StateCoordinator(
    stateStore,
    artifactStore,
  ).commit([event]);
  assert.equal(committed.status, "committed");
  assert.deepEqual(committed.snapshot.facts.log?.artifactRef, ref);
});

test("a failed state CAS does not mark an Artifact reference as live", async () => {
  class TrackingArtifactStore extends MemoryArtifactStore {
    markCalls = 0;

    override async markReferenced(
      ref: Parameters<MemoryArtifactStore["markReferenced"]>[0],
      referenced: boolean,
    ): Promise<void> {
      this.markCalls += 1;
      await super.markReferenced(ref, referenced);
    }
  }

  const artifacts = new TrackingArtifactStore(
    new TextEncoder().encode("deployment-key"),
  );
  const ref = await artifacts.put(new TextEncoder().encode("large log"), {
    mediaType: "text/plain",
  });
  const underlying = new MemoryStateStore();
  let raced = false;
  const racingStore: StateStore = {
    readSnapshot: (version) => underlying.readSnapshot(version),
    compareAndCommit: async (expectedVersion, mutations) => {
      if (!raced) {
        raced = true;
        const competing = await underlying.compareAndCommit(expectedVersion, [
          mutation("event-other", "log", "other", expectedVersion),
        ]);
        assert.equal(competing.committed, true);
        return { committed: false, currentVersion: expectedVersion + 1 };
      }
      return underlying.compareAndCommit(expectedVersion, mutations);
    },
  };
  const event: FactMutation = {
    ...mutation("event-1", "log", "stored", 0),
    artifactRef: ref,
  };

  const result = await new StateCoordinator(racingStore, artifacts).commit([
    event,
  ]);

  assert.equal(result.status, "conflict");
  assert.equal(artifacts.markCalls, 0);
});
