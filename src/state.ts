import { DatabaseSync } from "node:sqlite";

import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest, canonicalJson } from "./canonical.js";
import type {
  ArtifactRef,
  JsonValue,
  SourceRef,
} from "./protocol.js";

export interface FactRecord {
  key: string;
  value: JsonValue;
  sourceRefs: SourceRef[];
  lastEventId: string;
  lastUpdatedVersion: number;
  artifactRef?: ArtifactRef;
}

export interface StateSnapshot {
  version: number;
  facts: Record<string, FactRecord>;
  appliedEventIds: string[];
  appliedEventDigests: Record<string, string>;
}

export interface FactMutation {
  eventId: string;
  key: string;
  value: JsonValue;
  sourceRefs: SourceRef[];
  baseVersion: number;
  artifactRef?: ArtifactRef;
}

export interface StateConflictDetail {
  key: string;
  current: FactRecord | null;
  proposed: {
    eventId: string;
    value: JsonValue;
    sourceRefs: SourceRef[];
    artifactRef?: ArtifactRef;
  };
}

export interface StoreCommitSuccess {
  committed: true;
  snapshot: StateSnapshot;
}

export interface StoreCommitConflict {
  committed: false;
  currentVersion: number;
}

export type StoreCommitResult = StoreCommitSuccess | StoreCommitConflict;

export interface StateStore {
  readSnapshot(version?: number): Promise<StateSnapshot>;
  compareAndCommit(
    expectedVersion: number,
    mutations: FactMutation[],
  ): Promise<StoreCommitResult>;
}

export type StateCommitResult =
  | { status: "committed"; snapshot: StateSnapshot }
  | { status: "idempotent"; snapshot: StateSnapshot }
  | {
      status: "conflict";
      currentVersion: number;
      conflictKeys: string[];
      conflicts: StateConflictDetail[];
    }
  | {
      status: "rejected";
      code: "ARTIFACT_NOT_DURABLE" | "EVENT_ID_COLLISION";
      eventId: string;
    };

export type StateErrorCode =
  | "DUPLICATE_EVENT"
  | "DUPLICATE_KEY"
  | "EMPTY_COMMIT"
  | "INCONSISTENT_BASE_VERSION"
  | "INVALID_MUTATION"
  | "REFERENCE_TRACKING_FAILED"
  | "UNKNOWN_VERSION";

export class StateError extends Error {
  readonly code: StateErrorCode;

  constructor(code: StateErrorCode, message: string) {
    super(message);
    this.name = "StateError";
    this.code = code;
  }
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function initialSnapshot(): StateSnapshot {
  return {
    version: 0,
    facts: {},
    appliedEventIds: [],
    appliedEventDigests: {},
  };
}

function cloneSnapshot(snapshot: StateSnapshot): StateSnapshot {
  return JSON.parse(canonicalJson(snapshot)) as StateSnapshot;
}

function validateMutations(mutations: FactMutation[]): void {
  if (mutations.length === 0) {
    throw new StateError("EMPTY_COMMIT", "A state commit cannot be empty.");
  }
  const events = new Set<string>();
  const keys = new Set<string>();
  const baseVersion = mutations[0]?.baseVersion;
  for (const mutation of mutations) {
    if (
      mutation.eventId.length === 0 ||
      mutation.key.length === 0 ||
      !Number.isInteger(mutation.baseVersion) ||
      mutation.baseVersion < 0 ||
      mutation.sourceRefs.length === 0
    ) {
      throw new StateError(
        "INVALID_MUTATION",
        "State mutations require IDs, a valid base version, and provenance.",
      );
    }
    if (mutation.baseVersion !== baseVersion) {
      throw new StateError(
        "INCONSISTENT_BASE_VERSION",
        "Every mutation in an atomic batch must use the same base version.",
      );
    }
    if (events.has(mutation.eventId)) {
      throw new StateError(
        "DUPLICATE_EVENT",
        "Mutation event IDs must be unique within a batch.",
      );
    }
    if (keys.has(mutation.key)) {
      throw new StateError(
        "DUPLICATE_KEY",
        "A batch cannot mutate the same fact key twice.",
      );
    }
    events.add(mutation.eventId);
    keys.add(mutation.key);
  }
}

function applyMutations(
  snapshot: StateSnapshot,
  mutations: FactMutation[],
): StateSnapshot {
  const nextVersion = snapshot.version + 1;
  const next = cloneSnapshot(snapshot);
  next.version = nextVersion;
  for (const mutation of [...mutations].sort((left, right) =>
    compareText(left.eventId, right.eventId),
  )) {
    next.facts[mutation.key] = {
      key: mutation.key,
      value: mutation.value,
      sourceRefs: mutation.sourceRefs,
      lastEventId: mutation.eventId,
      lastUpdatedVersion: nextVersion,
      ...(mutation.artifactRef === undefined
        ? {}
        : { artifactRef: mutation.artifactRef }),
    };
    next.appliedEventIds.push(mutation.eventId);
    next.appliedEventDigests[mutation.eventId] = eventDigest(mutation);
  }
  next.appliedEventIds.sort(compareText);
  return cloneSnapshot(next);
}

export class MemoryStateStore implements StateStore {
  readonly #snapshots = new Map<number, StateSnapshot>([
    [0, initialSnapshot()],
  ]);
  #currentVersion = 0;

  async readSnapshot(version = this.#currentVersion): Promise<StateSnapshot> {
    const snapshot = this.#snapshots.get(version);
    if (snapshot === undefined) {
      throw new StateError(
        "UNKNOWN_VERSION",
        "State snapshot does not exist: " + version,
      );
    }
    return cloneSnapshot(snapshot);
  }

  async compareAndCommit(
    expectedVersion: number,
    mutations: FactMutation[],
  ): Promise<StoreCommitResult> {
    validateMutations(mutations);
    if (this.#currentVersion !== expectedVersion) {
      return { committed: false, currentVersion: this.#currentVersion };
    }
    const current = this.#snapshots.get(this.#currentVersion);
    if (current === undefined) {
      throw new StateError(
        "UNKNOWN_VERSION",
        "Current state snapshot is unavailable.",
      );
    }
    const next = applyMutations(current, mutations);
    this.#snapshots.set(next.version, next);
    this.#currentVersion = next.version;
    return { committed: true, snapshot: cloneSnapshot(next) };
  }
}

interface SnapshotRow {
  version: number;
  snapshot_json: string;
}

function asSnapshotRow(
  row: Record<string, unknown> | undefined,
): SnapshotRow | undefined {
  if (
    row === undefined ||
    typeof row.version !== "number" ||
    typeof row.snapshot_json !== "string"
  ) {
    return undefined;
  }
  return { version: row.version, snapshot_json: row.snapshot_json };
}

export class SqliteStateStore implements StateStore {
  readonly #database: DatabaseSync;

  constructor(path: string) {
    this.#database = new DatabaseSync(path, {
      allowExtension: false,
      defensive: true,
      timeout: 5_000,
    });
    this.#database.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS vcp_snapshots (
        version INTEGER PRIMARY KEY,
        snapshot_json TEXT NOT NULL
      ) STRICT;
    `);
    this.#database
      .prepare(
        "INSERT OR IGNORE INTO vcp_snapshots(version, snapshot_json) VALUES (?, ?)",
      )
      .run(0, canonicalJson(initialSnapshot()));
  }

  close(): void {
    this.#database.close();
  }

  async readSnapshot(version?: number): Promise<StateSnapshot> {
    const statement =
      version === undefined
        ? this.#database.prepare(
            "SELECT version, snapshot_json FROM vcp_snapshots ORDER BY version DESC LIMIT 1",
          )
        : this.#database.prepare(
            "SELECT version, snapshot_json FROM vcp_snapshots WHERE version = ?",
          );
    const row = asSnapshotRow(
      version === undefined ? statement.get() : statement.get(version),
    );
    if (row === undefined) {
      throw new StateError(
        "UNKNOWN_VERSION",
        "State snapshot does not exist: " + String(version),
      );
    }
    return cloneSnapshot(JSON.parse(row.snapshot_json) as StateSnapshot);
  }

  async compareAndCommit(
    expectedVersion: number,
    mutations: FactMutation[],
  ): Promise<StoreCommitResult> {
    validateMutations(mutations);
    this.#database.exec("BEGIN IMMEDIATE");
    try {
      const row = asSnapshotRow(
        this.#database
          .prepare(
            "SELECT version, snapshot_json FROM vcp_snapshots ORDER BY version DESC LIMIT 1",
          )
          .get(),
      );
      if (row === undefined) {
        throw new StateError(
          "UNKNOWN_VERSION",
          "Current state snapshot is unavailable.",
        );
      }
      if (row.version !== expectedVersion) {
        this.#database.exec("ROLLBACK");
        return { committed: false, currentVersion: row.version };
      }
      const current = JSON.parse(row.snapshot_json) as StateSnapshot;
      const next = applyMutations(current, mutations);
      this.#database
        .prepare(
          "INSERT INTO vcp_snapshots(version, snapshot_json) VALUES (?, ?)",
        )
        .run(next.version, canonicalJson(next));
      this.#database.exec("COMMIT");
      return { committed: true, snapshot: cloneSnapshot(next) };
    } catch (error) {
      if (this.#database.isTransaction) {
        this.#database.exec("ROLLBACK");
      }
      throw error;
    }
  }
}

function semanticDigest(
  fact: FactRecord | undefined,
): string {
  return canonicalDigest(
    fact === undefined
      ? null
      : {
          value: fact.value,
          artifactRef: fact.artifactRef ?? null,
        },
  );
}

function mutationDigest(mutation: FactMutation): string {
  return canonicalDigest({
    value: mutation.value,
    artifactRef: mutation.artifactRef ?? null,
  });
}

function eventDigest(mutation: FactMutation): string {
  return canonicalDigest(mutation);
}

function conflictDetails(
  current: StateSnapshot,
  mutations: FactMutation[],
  keys: string[],
): StateConflictDetail[] {
  const keySet = new Set(keys);
  return mutations
    .filter((mutation) => keySet.has(mutation.key))
    .sort((left, right) => compareText(left.key, right.key))
    .map((mutation) => ({
      key: mutation.key,
      current: current.facts[mutation.key] ?? null,
      proposed: {
        eventId: mutation.eventId,
        value: mutation.value,
        sourceRefs: mutation.sourceRefs,
        ...(mutation.artifactRef === undefined
          ? {}
          : { artifactRef: mutation.artifactRef }),
      },
    }));
}

export class StateCoordinator {
  readonly #store: StateStore;
  readonly #artifacts: ArtifactStore | undefined;

  constructor(store: StateStore, artifacts?: ArtifactStore) {
    this.#store = store;
    this.#artifacts = artifacts;
  }

  async #markCommittedArtifacts(mutations: FactMutation[]): Promise<void> {
    if (this.#artifacts === undefined) {
      return;
    }
    try {
      for (const mutation of mutations) {
        if (mutation.artifactRef !== undefined) {
          await this.#artifacts.markReferenced(mutation.artifactRef, true);
        }
      }
    } catch (error) {
      throw new StateError(
        "REFERENCE_TRACKING_FAILED",
        "State committed, but Artifact reference tracking must be reconciled: " +
          (error instanceof Error ? error.message : "unknown failure"),
      );
    }
  }

  async commit(mutations: FactMutation[]): Promise<StateCommitResult> {
    validateMutations(mutations);
    const baseVersion = mutations[0]?.baseVersion;
    if (baseVersion === undefined) {
      throw new StateError("EMPTY_COMMIT", "A state commit cannot be empty.");
    }

    while (true) {
      const current = await this.#store.readSnapshot();
      const applied = new Set(current.appliedEventIds);
      for (const mutation of mutations) {
        const recordedDigest = current.appliedEventDigests[mutation.eventId];
        if (
          recordedDigest !== undefined &&
          recordedDigest !== eventDigest(mutation)
        ) {
          return {
            status: "rejected",
            code: "EVENT_ID_COLLISION",
            eventId: mutation.eventId,
          };
        }
      }
      if (mutations.every((mutation) => applied.has(mutation.eventId))) {
        await this.#markCommittedArtifacts(mutations);
        return { status: "idempotent", snapshot: current };
      }
      if (mutations.some((mutation) => applied.has(mutation.eventId))) {
        const keys = mutations
          .filter((mutation) => !applied.has(mutation.eventId))
          .map((mutation) => mutation.key)
          .sort(compareText);
        return {
          status: "conflict",
          currentVersion: current.version,
          conflictKeys: keys,
          conflicts: conflictDetails(current, mutations, keys),
        };
      }
      if (baseVersion > current.version) {
        const keys = mutations.map((mutation) => mutation.key).sort(compareText);
        return {
          status: "conflict",
          currentVersion: current.version,
          conflictKeys: keys,
          conflicts: conflictDetails(current, mutations, keys),
        };
      }
      const base = await this.#store.readSnapshot(baseVersion);
      const conflictKeys = mutations
        .filter((mutation) => {
          const baseDigest = semanticDigest(base.facts[mutation.key]);
          const currentDigest = semanticDigest(current.facts[mutation.key]);
          return (
            baseDigest !== currentDigest &&
            mutationDigest(mutation) !== currentDigest
          );
        })
        .map((mutation) => mutation.key)
        .sort(compareText);
      if (conflictKeys.length > 0) {
        return {
          status: "conflict",
          currentVersion: current.version,
          conflictKeys,
          conflicts: conflictDetails(current, mutations, conflictKeys),
        };
      }

      for (const mutation of mutations) {
        if (mutation.artifactRef === undefined) {
          continue;
        }
        if (this.#artifacts === undefined) {
          return {
            status: "rejected",
            code: "ARTIFACT_NOT_DURABLE",
            eventId: mutation.eventId,
          };
        }
        try {
          const stat = await this.#artifacts.stat(mutation.artifactRef);
          if (
            !stat.exists ||
            stat.byteLength !== mutation.artifactRef.byteLength ||
            stat.storageDigest !== mutation.artifactRef.storageDigest
          ) {
            return {
              status: "rejected",
              code: "ARTIFACT_NOT_DURABLE",
              eventId: mutation.eventId,
            };
          }
        } catch {
          return {
            status: "rejected",
            code: "ARTIFACT_NOT_DURABLE",
            eventId: mutation.eventId,
          };
        }
      }

      const result = await this.#store.compareAndCommit(
        current.version,
        mutations,
      );
      if (result.committed) {
        await this.#markCommittedArtifacts(mutations);
        return { status: "committed", snapshot: result.snapshot };
      }
    }
  }
}
