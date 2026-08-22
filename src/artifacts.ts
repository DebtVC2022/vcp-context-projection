import {
  link,
  mkdir,
  readFile,
  unlink,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";

import { keyedArtifactId, sha256 } from "./canonical.js";
import type { ArtifactRef, ArtifactStat } from "./protocol.js";

export type ArtifactErrorCode =
  | "ARTIFACT_NOT_FOUND"
  | "INTEGRITY_MISMATCH"
  | "INVALID_ARTIFACT_ID";

export class ArtifactError extends Error {
  readonly code: ArtifactErrorCode;

  constructor(code: ArtifactErrorCode, message: string) {
    super(message);
    this.name = "ArtifactError";
    this.code = code;
  }
}

export interface ArtifactPutOptions {
  mediaType: string;
  view?: ArtifactRef["view"];
  parentArtifactId?: string;
  retentionLease?: string;
  versionLease?: string;
}

export interface ArtifactStore {
  put(bytes: Uint8Array, options: ArtifactPutOptions): Promise<ArtifactRef>;
  get(ref: ArtifactRef): Promise<Uint8Array>;
  stat(ref: ArtifactRef): Promise<ArtifactStat>;
  markReferenced(ref: ArtifactRef, referenced: boolean): Promise<void>;
  listGcCandidates(): Promise<ArtifactRef[]>;
}

export interface MemoryArtifactBacking {
  objects: Map<string, Uint8Array>;
}

function createRef(
  key: Uint8Array,
  bytes: Uint8Array,
  locator: string,
  options: ArtifactPutOptions,
): ArtifactRef {
  const ref: ArtifactRef = {
    artifactId: keyedArtifactId(key, bytes),
    storageDigest: sha256(bytes),
    mediaType: options.mediaType,
    byteLength: bytes.byteLength,
    view: options.view ?? "raw",
    storeLocator: locator,
  };
  if (options.parentArtifactId !== undefined) {
    ref.parentArtifactId = options.parentArtifactId;
  }
  if (options.retentionLease !== undefined) {
    ref.retentionLease = options.retentionLease;
  }
  if (options.versionLease !== undefined) {
    ref.versionLease = options.versionLease;
  }
  return ref;
}

function verifyBytes(
  key: Uint8Array,
  bytes: Uint8Array,
  ref: ArtifactRef,
): void {
  if (sha256(bytes) !== ref.storageDigest) {
    throw new ArtifactError(
      "INTEGRITY_MISMATCH",
      "Stored bytes do not match the Artifact storage digest.",
    );
  }
  if (keyedArtifactId(key, bytes) !== ref.artifactId) {
    throw new ArtifactError(
      "INTEGRITY_MISMATCH",
      "Stored bytes do not match the keyed Artifact identity.",
    );
  }
}

export class MemoryArtifactStore implements ArtifactStore {
  readonly #key: Uint8Array;
  readonly #backing: MemoryArtifactBacking;
  readonly #refs = new Map<string, ArtifactRef>();
  readonly #referenced = new Set<string>();

  constructor(key: Uint8Array, backing?: MemoryArtifactBacking) {
    this.#key = Uint8Array.from(key);
    this.#backing = backing ?? { objects: new Map() };
  }

  async put(
    bytes: Uint8Array,
    options: ArtifactPutOptions,
  ): Promise<ArtifactRef> {
    const stored = Uint8Array.from(bytes);
    const artifactId = keyedArtifactId(this.#key, stored);
    const ref = createRef(
      this.#key,
      stored,
      "memory://" + artifactId,
      options,
    );
    const existing = this.#backing.objects.get(artifactId);
    if (existing !== undefined) {
      verifyBytes(this.#key, existing, ref);
    } else {
      this.#backing.objects.set(artifactId, stored);
    }
    this.#refs.set(artifactId, ref);
    return { ...ref };
  }

  async get(ref: ArtifactRef): Promise<Uint8Array> {
    const bytes = this.#backing.objects.get(ref.artifactId);
    if (bytes === undefined) {
      throw new ArtifactError(
        "ARTIFACT_NOT_FOUND",
        "Artifact is not present in the memory store.",
      );
    }
    verifyBytes(this.#key, bytes, ref);
    this.#refs.set(ref.artifactId, { ...ref });
    return Uint8Array.from(bytes);
  }

  async stat(ref: ArtifactRef): Promise<ArtifactStat> {
    const bytes = this.#backing.objects.get(ref.artifactId);
    if (bytes === undefined) {
      return {
        exists: false,
        byteLength: 0,
        storageDigest: ref.storageDigest,
      };
    }
    verifyBytes(this.#key, bytes, ref);
    return {
      exists: true,
      byteLength: bytes.byteLength,
      storageDigest: sha256(bytes),
    };
  }

  async markReferenced(
    ref: ArtifactRef,
    referenced: boolean,
  ): Promise<void> {
    if (referenced) {
      this.#referenced.add(ref.artifactId);
    } else {
      this.#referenced.delete(ref.artifactId);
    }
  }

  async listGcCandidates(): Promise<ArtifactRef[]> {
    return [...this.#refs.values()]
      .filter(
        (ref) =>
          !this.#referenced.has(ref.artifactId) &&
          ref.retentionLease === undefined &&
          ref.versionLease === undefined,
      )
      .sort((left, right) => left.artifactId.localeCompare(right.artifactId))
      .map((ref) => ({ ...ref }));
  }
}

function artifactHex(artifactId: string): string {
  const prefix = "hmac-sha256:";
  const hex = artifactId.startsWith(prefix)
    ? artifactId.slice(prefix.length)
    : "";
  if (!/^[a-f0-9]{64}$/.test(hex)) {
    throw new ArtifactError(
      "INVALID_ARTIFACT_ID",
      "Artifact ID is not a keyed SHA-256 identifier.",
    );
  }
  return hex;
}

function isNodeError(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === code
  );
}

export class LocalCasArtifactStore implements ArtifactStore {
  readonly #root: string;
  readonly #key: Uint8Array;
  readonly #refs = new Map<string, ArtifactRef>();
  readonly #referenced = new Set<string>();

  constructor(root: string, key: Uint8Array) {
    this.#root = resolve(root);
    this.#key = Uint8Array.from(key);
  }

  #pathFor(artifactId: string): string {
    const hex = artifactHex(artifactId);
    const path = resolve(this.#root, hex.slice(0, 2), hex.slice(2) + ".blob");
    if (!path.startsWith(this.#root + sep)) {
      throw new ArtifactError(
        "INVALID_ARTIFACT_ID",
        "Artifact path escaped the configured store root.",
      );
    }
    return path;
  }

  async put(
    bytes: Uint8Array,
    options: ArtifactPutOptions,
  ): Promise<ArtifactRef> {
    const stored = Uint8Array.from(bytes);
    const artifactId = keyedArtifactId(this.#key, stored);
    const path = this.#pathFor(artifactId);
    const ref = createRef(this.#key, stored, path, options);
    await mkdir(dirname(path), { recursive: true });

    try {
      const existing = await readFile(path);
      verifyBytes(this.#key, existing, ref);
      this.#refs.set(artifactId, ref);
      return { ...ref };
    } catch (error) {
      if (!isNodeError(error, "ENOENT")) {
        throw error;
      }
    }

    const temporary = path + "." + randomUUID() + ".tmp";
    await writeFile(temporary, stored, { flag: "wx" });
    try {
      try {
        await link(temporary, path);
      } catch (error) {
        if (!isNodeError(error, "EEXIST")) {
          throw error;
        }
      }
    } finally {
      await unlink(temporary).catch((error: unknown) => {
        if (!isNodeError(error, "ENOENT")) {
          throw error;
        }
      });
    }

    const persisted = await readFile(path);
    verifyBytes(this.#key, persisted, ref);
    this.#refs.set(artifactId, ref);
    return { ...ref };
  }

  async get(ref: ArtifactRef): Promise<Uint8Array> {
    const path = this.#pathFor(ref.artifactId);
    let bytes: Uint8Array;
    try {
      bytes = await readFile(path);
    } catch (error) {
      if (isNodeError(error, "ENOENT")) {
        throw new ArtifactError(
          "ARTIFACT_NOT_FOUND",
          "Artifact is not present in the local CAS.",
        );
      }
      throw error;
    }
    verifyBytes(this.#key, bytes, ref);
    this.#refs.set(ref.artifactId, { ...ref, storeLocator: path });
    return Uint8Array.from(bytes);
  }

  async stat(ref: ArtifactRef): Promise<ArtifactStat> {
    try {
      const bytes = await this.get(ref);
      return {
        exists: true,
        byteLength: bytes.byteLength,
        storageDigest: sha256(bytes),
      };
    } catch (error) {
      if (
        error instanceof ArtifactError &&
        error.code === "ARTIFACT_NOT_FOUND"
      ) {
        return {
          exists: false,
          byteLength: 0,
          storageDigest: ref.storageDigest,
        };
      }
      throw error;
    }
  }

  async markReferenced(
    ref: ArtifactRef,
    referenced: boolean,
  ): Promise<void> {
    if (referenced) {
      this.#referenced.add(ref.artifactId);
    } else {
      this.#referenced.delete(ref.artifactId);
    }
  }

  async listGcCandidates(): Promise<ArtifactRef[]> {
    return [...this.#refs.values()]
      .filter(
        (ref) =>
          !this.#referenced.has(ref.artifactId) &&
          ref.retentionLease === undefined &&
          ref.versionLease === undefined,
      )
      .sort((left, right) => left.artifactId.localeCompare(right.artifactId))
      .map((ref) => ({ ...ref }));
  }
}
