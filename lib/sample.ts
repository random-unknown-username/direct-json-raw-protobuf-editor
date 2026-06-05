import { encodeJsonToProtobuf } from "./protobuf";
import { bytesToBase64, bytesToHex, bytesToEscaped } from "./bytes";

export const SAMPLE_JSON = {
  "1": "satvik",
  "2": 16,
  "3": true,
  "4": {
    "1": "nested",
  },
  "5": { $type: "bytes", encoding: "base64", value: "aGVsbG8=" },
};

export const SAMPLE_SCHEMA = `syntax = "proto3";

message RawExample {
  string username = 1;
  uint32 age = 2;
  bool active = 3;
  Nested nested = 4;
  bytes payload = 5;
}

message Nested {
  string label = 1;
}`;

export function buildSample() {
  const bytes = encodeJsonToProtobuf(SAMPLE_JSON);

  return {
    bytes,
    hex: bytesToHex(bytes),
    base64: bytesToBase64(bytes),
    escaped: bytesToEscaped(bytes),
    json: JSON.stringify(SAMPLE_JSON, null, 2),
    schema: SAMPLE_SCHEMA,
  };
}
