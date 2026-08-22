import { createHash, createHmac } from "node:crypto";

export type ProtocolErrorCode =
  | "CYCLIC_JSON_VALUE"
  | "NON_FINITE_NUMBER"
  | "UNSUPPORTED_JSON_OBJECT"
  | "UNSUPPORTED_JSON_VALUE";

export class ProtocolError extends Error {
  readonly code: ProtocolErrorCode;
  readonly path: string;

  constructor(code: ProtocolErrorCode, path: string, message: string) {
    super(message);
    this.name = "ProtocolError";
    this.code = code;
    this.path = path;
  }
}

function encodeCanonical(
  value: unknown,
  path: string,
  active: WeakSet<object>,
): string {
  if (value === null) {
    return "null";
  }

  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new ProtocolError(
        "NON_FINITE_NUMBER",
        path,
        "Canonical JSON only accepts finite numbers.",
      );
    }
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }

  if (typeof value !== "object") {
    throw new ProtocolError(
      "UNSUPPORTED_JSON_VALUE",
      path,
      "Canonical JSON does not accept this value type.",
    );
  }

  if (active.has(value)) {
    throw new ProtocolError(
      "CYCLIC_JSON_VALUE",
      path,
      "Canonical JSON does not accept cyclic values.",
    );
  }

  active.add(value);
  try {
    if (Array.isArray(value)) {
      const items = value.map((item, index) =>
        encodeCanonical(item, path + "[" + index + "]", active),
      );
      return "[" + items.join(",") + "]";
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new ProtocolError(
        "UNSUPPORTED_JSON_OBJECT",
        path,
        "Canonical JSON only accepts plain objects.",
      );
    }

    const record = value as Record<string, unknown>;
    const fields = Object.keys(record)
      .sort()
      .map((key) => {
        const encoded = encodeCanonical(record[key], path + "." + key, active);
        return JSON.stringify(key) + ":" + encoded;
      });
    return "{" + fields.join(",") + "}";
  } finally {
    active.delete(value);
  }
}

export function canonicalJson(value: unknown): string {
  return encodeCanonical(value, "$", new WeakSet<object>());
}

export function sha256(value: Uint8Array | string): string {
  return "sha256:" + createHash("sha256").update(value).digest("hex");
}

export function keyedArtifactId(
  key: Uint8Array,
  bytes: Uint8Array,
): string {
  return (
    "hmac-sha256:" +
    createHmac("sha256", key).update(bytes).digest("hex")
  );
}

export function canonicalDigest(value: unknown): string {
  return sha256(canonicalJson(value));
}
