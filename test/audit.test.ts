import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  FileAuditBacking,
  HashChainAuditStore,
  MemoryAuditBacking,
} from "../src/audit.js";

function event(eventId: string) {
  return {
    eventId,
    eventType: "projection",
    occurredAt: "2026-08-22T00:00:00.000Z",
    payload: { transactionId: eventId },
  };
}

test("append creates a verifiable local hash chain and checkpoint", async () => {
  const audit = new HashChainAuditStore(new MemoryAuditBacking());
  await audit.append(event("event-1"));
  await audit.append(event("event-2"));
  const checkpoint = await audit.checkpoint();

  assert.equal(checkpoint.length, 2);
  assert.match(checkpoint.headHash, /^sha256:[a-f0-9]{64}$/);
  assert.deepEqual(await audit.verifyChain(checkpoint), {
    valid: true,
    length: 2,
    headHash: checkpoint.headHash,
  });
});

test("mutation, deletion, and reordering fail against a trusted checkpoint", async () => {
  const backing = new MemoryAuditBacking();
  const audit = new HashChainAuditStore(backing);
  await audit.append(event("event-1"));
  await audit.append(event("event-2"));
  await audit.append(event("event-3"));
  const checkpoint = await audit.checkpoint();

  const original = await backing.readAll();
  backing.records[1]!.event.payload = { transactionId: "tampered" };
  assert.equal((await audit.verifyChain(checkpoint)).valid, false);

  backing.records = original.slice(0, 2);
  assert.equal((await audit.verifyChain(checkpoint)).valid, false);

  backing.records = [original[1]!, original[0]!, original[2]!];
  assert.equal((await audit.verifyChain(checkpoint)).valid, false);
});

test("file audit backing persists append-only records across reopen", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "vcp-audit-"));
  const path = join(root, "audit.jsonl");
  t.after(async () => rm(root, { recursive: true, force: true }));

  const first = new HashChainAuditStore(new FileAuditBacking(path));
  await first.append(event("event-1"));
  const checkpoint = await first.checkpoint();

  const reopened = new HashChainAuditStore(new FileAuditBacking(path));
  assert.deepEqual(await reopened.verifyChain(checkpoint), {
    valid: true,
    length: 1,
    headHash: checkpoint.headHash,
  });
});
