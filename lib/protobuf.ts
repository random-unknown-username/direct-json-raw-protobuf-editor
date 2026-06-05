import { base64ToBytes, bytesToBase64, bytesToHex, hexToBytes } from "./bytes";

export type WireType = 0 | 1 | 2 | 5;

export type RawField = {
  path: string;
  key: string;
  fieldNumber: number;
  fieldName?: string;
  schemaType?: string;
  wireType: WireType;
  wireTypeName: string;
  offset: number;
  endOffset: number;
  raw: string;
  value: unknown;
  interpretations: string[];
};

export type SchemaField = {
  name: string;
  number: number;
  type: string;
  repeated: boolean;
};

export type SchemaInfo = {
  fieldsByNumber: Record<string, SchemaField>;
  fieldsByName: Record<string, SchemaField>;
};

export type DecodeResult = {
  json: Record<string, unknown>;
  fields: RawField[];
};

type AdvancedValue =
  | { $type: "varint"; value: number | string | boolean }
  | { $type: "fixed32"; value: number }
  | { $type: "fixed64"; value: number | string }
  | { $type: "bytes"; encoding?: "hex" | "base64" | "utf8"; value: string }
  | { $type: "string"; value: string }
  | { $type: "message"; value: Record<string, unknown> };

const WIRE_NAMES: Record<WireType, string> = {
  0: "varint",
  1: "fixed64",
  2: "length-delimited",
  5: "fixed32",
};

function isAdvancedValue(value: unknown): value is AdvancedValue {
  return (
    typeof value === "object" &&
    value !== null &&
    "$type" in value &&
    "value" in value
  );
}

function assertWireType(wireType: number): asserts wireType is WireType {
  if (wireType !== 0 && wireType !== 1 && wireType !== 2 && wireType !== 5) {
    throw new Error(`Unsupported wire type ${wireType}.`);
  }
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;

  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }

  return out;
}

function readVarint(bytes: Uint8Array, offset: number): { value: bigint; next: number } {
  let result = 0n;
  let shift = 0n;

  for (let index = offset; index < bytes.length; index += 1) {
    const byte = bytes[index];
    result |= BigInt(byte & 0x7f) << shift;

    if ((byte & 0x80) === 0) {
      return { value: result, next: index + 1 };
    }

    shift += 7n;
    if (shift > 70n) {
      throw new Error(`Varint too long at offset ${offset}.`);
    }
  }

  throw new Error(`Truncated varint at offset ${offset}.`);
}

function writeVarint(input: bigint | number | string | boolean): Uint8Array {
  let value =
    typeof input === "boolean"
      ? input
        ? 1n
        : 0n
      : typeof input === "bigint"
        ? input
        : BigInt(input);

  if (value < 0n) {
    throw new Error("Negative varints are not supported in raw mode.");
  }

  const bytes: number[] = [];

  do {
    let byte = Number(value & 0x7fn);
    value >>= 7n;
    if (value !== 0n) byte |= 0x80;
    bytes.push(byte);
  } while (value !== 0n);

  return new Uint8Array(bytes);
}

function bigintToJson(value: bigint): number | string | boolean {
  if (value === 0n) return false;
  if (value === 1n) return true;
  if (value <= BigInt(Number.MAX_SAFE_INTEGER)) return Number(value);
  return value.toString();
}

function bytesToUtf8(bytes: Uint8Array): string | null {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const printable = Array.from(text).every((char) => {
      const code = char.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || code >= 32;
    });
    return printable ? text : null;
  } catch {
    return null;
  }
}

function utf8ToBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function readFixed32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) throw new Error(`Truncated fixed32 at offset ${offset}.`);
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);
}

function readFixed64(bytes: Uint8Array, offset: number): string {
  if (offset + 8 > bytes.length) throw new Error(`Truncated fixed64 at offset ${offset}.`);
  const low = BigInt(readFixed32(bytes, offset));
  const high = BigInt(readFixed32(bytes, offset + 4));
  return ((high << 32n) | low).toString();
}

function writeFixed32(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value >>> 0, true);
  return out;
}

function writeFixed64(value: number | string): Uint8Array {
  let bigint = BigInt(value);
  const out = new Uint8Array(8);

  for (let index = 0; index < 8; index += 1) {
    out[index] = Number(bigint & 0xffn);
    bigint >>= 8n;
  }

  return out;
}

function maybeDecodeMessage(bytes: Uint8Array, schema?: SchemaInfo, path = ""): DecodeResult | null {
  if (bytes.length === 0) return null;

  try {
    const decoded = decodeRawProtobuf(bytes, schema, path);
    return decoded.fields.length > 0 && decoded.fields.at(-1)?.endOffset === bytes.length
      ? decoded
      : null;
  } catch {
    return null;
  }
}

function pushJsonValue(target: Record<string, unknown>, key: string, value: unknown): void {
  if (!(key in target)) {
    target[key] = value;
    return;
  }

  const previous = target[key];
  target[key] = Array.isArray(previous) ? [...previous, value] : [previous, value];
}

export function parseProtoSchema(input: string): SchemaInfo {
  const fieldsByNumber: Record<string, SchemaField> = {};
  const fieldsByName: Record<string, SchemaField> = {};
  const fieldPattern =
    /^\s*(?:(repeated|optional|required)\s+)?([.\w<>]+)\s+(\w+)\s*=\s*(\d+)/gm;

  for (const match of input.matchAll(fieldPattern)) {
    const [, label, type, name, number] = match;
    const field = {
      name,
      number: Number(number),
      type,
      repeated: label === "repeated",
    };
    fieldsByNumber[number] = field;
    fieldsByName[name] = field;
  }

  return { fieldsByNumber, fieldsByName };
}

export function decodeRawProtobuf(
  bytes: Uint8Array,
  schema?: SchemaInfo,
  basePath = "",
): DecodeResult {
  const json: Record<string, unknown> = {};
  const fields: RawField[] = [];
  let offset = 0;

  while (offset < bytes.length) {
    const fieldOffset = offset;
    const tag = readVarint(bytes, offset);
    offset = tag.next;

    const fieldNumber = Number(tag.value >> 3n);
    const wireTypeNumber = Number(tag.value & 7n);
    assertWireType(wireTypeNumber);

    if (fieldNumber <= 0) throw new Error(`Invalid field number ${fieldNumber}.`);

    const schemaField = schema?.fieldsByNumber[String(fieldNumber)];
    const key = schemaField?.name ?? String(fieldNumber);
    const path = basePath ? `${basePath}.${key}` : key;
    let value: unknown;
    const interpretations: string[] = [];

    if (wireTypeNumber === 0) {
      const read = readVarint(bytes, offset);
      offset = read.next;
      value = schemaField?.type === "bool" ? read.value !== 0n : bigintToJson(read.value);
      interpretations.push(`varint ${read.value.toString()}`);
      interpretations.push(`bool ${read.value !== 0n}`);
    } else if (wireTypeNumber === 1) {
      value = readFixed64(bytes, offset);
      offset += 8;
      interpretations.push(`fixed64 ${value}`);
    } else if (wireTypeNumber === 5) {
      value = readFixed32(bytes, offset);
      offset += 4;
      interpretations.push(`fixed32 ${value}`);
    } else {
      const length = readVarint(bytes, offset);
      offset = length.next;
      const end = offset + Number(length.value);
      if (end > bytes.length) throw new Error(`Truncated length-delimited field ${fieldNumber}.`);

      const payload = bytes.slice(offset, end);
      const text = bytesToUtf8(payload);
      const nested = maybeDecodeMessage(payload, schema, path);
      offset = end;

      if (schemaField?.type === "bytes") {
        value = { $type: "bytes", encoding: "base64", value: bytesToBase64(payload) };
      } else if (schemaField && schemaField.type !== "string" && nested) {
        value = nested.json;
        fields.push(...nested.fields);
      } else if (schemaField?.type === "string") {
        value = text ?? { $type: "bytes", encoding: "base64", value: bytesToBase64(payload) };
      } else if (text !== null) {
        value = text;
      } else if (nested) {
        value = nested.json;
        fields.push(...nested.fields);
      } else {
        value = { $type: "bytes", encoding: "base64", value: bytesToBase64(payload) };
      }

      interpretations.push(`bytes ${bytesToHex(payload)}`);
      if (text !== null) interpretations.push(`string "${text}"`);
      if (nested) interpretations.push("nested message");
      interpretations.push(`base64 ${bytesToBase64(payload)}`);
    }

    pushJsonValue(json, key, value);
    fields.push({
      path,
      key,
      fieldNumber,
      fieldName: schemaField?.name,
      schemaType: schemaField?.type,
      wireType: wireTypeNumber,
      wireTypeName: WIRE_NAMES[wireTypeNumber],
      offset: fieldOffset,
      endOffset: offset,
      raw: bytesToHex(bytes.slice(fieldOffset, offset)),
      value,
      interpretations,
    });
  }

  return { json, fields };
}

function resolveField(key: string, schema?: SchemaInfo): SchemaField | undefined {
  return schema?.fieldsByName[key] ?? schema?.fieldsByNumber[key];
}

function fieldNumberForKey(key: string, schema?: SchemaInfo): number {
  const field = resolveField(key, schema);
  const number = field?.number ?? Number(key);

  if (!Number.isInteger(number) || number <= 0) {
    throw new Error(`Field key "${key}" is not a numeric field id or schema field name.`);
  }

  return number;
}

function schemaTypeToAdvanced(type?: string): AdvancedValue["$type"] | null {
  if (!type) return null;
  if (type === "string") return "string";
  if (type === "bytes") return "bytes";
  if (type === "fixed32" || type === "sfixed32" || type === "float") return "fixed32";
  if (type === "fixed64" || type === "sfixed64" || type === "double") return "fixed64";
  if (/^(bool|u?int32|u?int64|sint32|sint64|enum)$/.test(type)) return "varint";
  return "message";
}

function encodeSingleValue(fieldNumber: number, value: unknown, schemaField?: SchemaField): Uint8Array {
  const inferredType = isAdvancedValue(value)
    ? value.$type
    : schemaTypeToAdvanced(schemaField?.type);

  if (isAdvancedValue(value)) {
    if (value.$type === "varint") {
      return concatBytes([writeVarint((fieldNumber << 3) | 0), writeVarint(value.value)]);
    }
    if (value.$type === "fixed64") {
      return concatBytes([writeVarint((fieldNumber << 3) | 1), writeFixed64(value.value)]);
    }
    if (value.$type === "fixed32") {
      return concatBytes([writeVarint((fieldNumber << 3) | 5), writeFixed32(value.value)]);
    }

    let payload: Uint8Array;
    if (value.$type === "string") payload = utf8ToBytes(value.value);
    else if (value.$type === "message") payload = encodeJsonToProtobuf(value.value);
    else if (value.encoding === "hex") payload = hexToBytes(value.value);
    else if (value.encoding === "utf8") payload = utf8ToBytes(value.value);
    else payload = base64ToBytes(value.value);

    return concatBytes([
      writeVarint((fieldNumber << 3) | 2),
      writeVarint(payload.length),
      payload,
    ]);
  }

  if (inferredType === "bytes") {
    throw new Error(`Field ${fieldNumber} has bytes type; use {$type:"bytes", value:"..."}.`);
  }

  if (inferredType === "fixed32") {
    if (typeof value !== "number") throw new Error(`Field ${fieldNumber} fixed32 needs a number.`);
    return concatBytes([writeVarint((fieldNumber << 3) | 5), writeFixed32(value)]);
  }

  if (inferredType === "fixed64") {
    if (typeof value !== "number" && typeof value !== "string") {
      throw new Error(`Field ${fieldNumber} fixed64 needs a number or string.`);
    }
    return concatBytes([writeVarint((fieldNumber << 3) | 1), writeFixed64(value)]);
  }

  if (typeof value === "string") {
    const payload = utf8ToBytes(value);
    return concatBytes([
      writeVarint((fieldNumber << 3) | 2),
      writeVarint(payload.length),
      payload,
    ]);
  }

  if (typeof value === "boolean" || typeof value === "number") {
    return concatBytes([writeVarint((fieldNumber << 3) | 0), writeVarint(value)]);
  }

  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const payload = encodeJsonToProtobuf(value as Record<string, unknown>);
    return concatBytes([
      writeVarint((fieldNumber << 3) | 2),
      writeVarint(payload.length),
      payload,
    ]);
  }

  throw new Error(`Cannot encode field ${fieldNumber} from ${typeof value}.`);
}

export function encodeJsonToProtobuf(
  json: Record<string, unknown>,
  schema?: SchemaInfo,
): Uint8Array {
  const parts: Uint8Array[] = [];

  for (const [key, value] of Object.entries(json)) {
    const schemaField = resolveField(key, schema);
    const fieldNumber = fieldNumberForKey(key, schema);
    const values = Array.isArray(value) ? value : [value];

    for (const item of values) {
      parts.push(encodeSingleValue(fieldNumber, item, schemaField));
    }
  }

  return concatBytes(parts);
}
