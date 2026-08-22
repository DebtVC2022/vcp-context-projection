import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

import { canonicalDigest, canonicalJson } from "./canonical.js";
import type { JsonValue } from "./protocol.js";

export interface AuditEvent {
  eventId: string;
  eventType: string;
  occurredAt: string;
  payload: JsonValue;
}

export interface AuditRecord {
  sequence: number;
  previousHash: string;
  event: AuditEvent;
  recordHash: string;
}

export interface AuditCheckpoint {
  length: number;
  headHash: string;
}

export type AuditVerification =
  | { valid: true; length: number; headHash: string }
  | { valid: false; length: number; headHash: string; reason: string };

export interface AuditBacking {
  readAll(): Promise<AuditRecord[]>;
  append(record: AuditRecord): Promise<void>;
}

const GENESIS_HASH = canonicalDigest("vcp-audit-genesis-v1");

function cloneRecords(records: AuditRecord[]): AuditRecord[] {
  return JSON.parse(canonicalJson(records)) as AuditRecord[];
}

function recordHash(
  sequence: number,
  previousHash: string,
  event: AuditEvent,
): string {
  return canonicalDigest({ event, previousHash, sequence });
}

export class MemoryAuditBacking implements AuditBacking {
  records: AuditRecord[] = [];

  async readAll(): Promise<AuditRecord[]> {
    return cloneRecords(this.records);
  }

  async append(record: AuditRecord): Promise<void> {
    this.records.push(cloneRecords([record])[0]!);
  }
}

function isNodeError(error: unknown, code: string): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === code
  );
}

export class FileAuditBacking implements AuditBacking {
  readonly #path: string;

  constructor(path: string) {
    this.#path = path;
  }

  async readAll(): Promise<AuditRecord[]> {
    let content: string;
    try {
      content = await readFile(this.#path, "utf8");
    } catch (error) {
      if (isNodeError(error, "ENOENT")) {
        return [];
      }
      throw error;
    }
    if (content.length === 0) {
      return [];
    }
    return content
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as AuditRecord);
  }

  async append(record: AuditRecord): Promise<void> {
    await mkdir(dirname(this.#path), { recursive: true });
    await appendFile(this.#path, canonicalJson(record) + "\n", {
      encoding: "utf8",
      flag: "a",
    });
  }
}

function verifyRecords(
  records: AuditRecord[],
  expected?: AuditCheckpoint,
): AuditVerification {
  let previousHash = GENESIS_HASH;
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    if (record === undefined) {
      return {
        valid: false,
        length: records.length,
        headHash: previousHash,
        reason: "Audit sequence contains a missing record.",
      };
    }
    const expectedHash = recordHash(index, previousHash, record.event);
    if (
      record.sequence !== index ||
      record.previousHash !== previousHash ||
      record.recordHash !== expectedHash
    ) {
      return {
        valid: false,
        length: records.length,
        headHash: previousHash,
        reason: "Audit record failed sequence or hash-chain verification.",
      };
    }
    previousHash = record.recordHash;
  }
  if (
    expected !== undefined &&
    (expected.length !== records.length || expected.headHash !== previousHash)
  ) {
    return {
      valid: false,
      length: records.length,
      headHash: previousHash,
      reason: "Audit log does not match the trusted checkpoint.",
    };
  }
  return { valid: true, length: records.length, headHash: previousHash };
}

export class HashChainAuditStore {
  readonly #backing: AuditBacking;
  #pending: Promise<void> = Promise.resolve();

  constructor(backing: AuditBacking) {
    this.#backing = backing;
  }

  async append(event: AuditEvent): Promise<AuditRecord> {
    let appended: AuditRecord | undefined;
    const operation = this.#pending.then(async () => {
      const records = await this.#backing.readAll();
      const verification = verifyRecords(records);
      if (!verification.valid) {
        throw new Error("Cannot append to an invalid audit chain.");
      }
      const record: AuditRecord = {
        sequence: records.length,
        previousHash: verification.headHash,
        event,
        recordHash: recordHash(records.length, verification.headHash, event),
      };
      await this.#backing.append(record);
      appended = record;
    });
    this.#pending = operation.catch(() => undefined);
    await operation;
    if (appended === undefined) {
      throw new Error("Audit append did not produce a record.");
    }
    return cloneRecords([appended])[0]!;
  }

  async checkpoint(): Promise<AuditCheckpoint> {
    await this.#pending;
    const verification = verifyRecords(await this.#backing.readAll());
    if (!verification.valid) {
      throw new Error("Cannot checkpoint an invalid audit chain.");
    }
    return {
      length: verification.length,
      headHash: verification.headHash,
    };
  }

  async verifyChain(
    expected?: AuditCheckpoint,
  ): Promise<AuditVerification> {
    await this.#pending;
    try {
      return verifyRecords(await this.#backing.readAll(), expected);
    } catch (error) {
      return {
        valid: false,
        length: 0,
        headHash: GENESIS_HASH,
        reason:
          error instanceof Error
            ? "Audit backing could not be parsed: " + error.message
            : "Audit backing could not be parsed.",
      };
    }
  }
}
