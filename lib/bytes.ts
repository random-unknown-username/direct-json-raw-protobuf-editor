export type InputFormat = "auto" | "hex" | "base64" | "escaped" | "excaped";

const HEX_BYTE = /^[0-9a-fA-F]{2}$/;
const HEX_INPUT = /^[0-9a-fA-F\s:,_-]*$/;
const BASE64_INPUT = /^[A-Za-z0-9+/=\s]*$/;

function normalizeEscapedFormat(format: InputFormat): Exclude<InputFormat, "excaped"> {
  return format === "excaped" ? "escaped" : format;
}

function binaryStringToBytes(binary: string): Uint8Array {
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

function bytesToBinaryString(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return binary;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function hexToBytes(input: string): Uint8Array {
  const clean = input.replace(/[\s:,_-]/g, "");

  if (clean.length % 2 !== 0) {
    throw new Error("Invalid hex: odd number of characters.");
  }

  if (!HEX_INPUT.test(input)) {
    throw new Error("Invalid hex: contains non-hex characters.");
  }

  const bytes = new Uint8Array(clean.length / 2);

  for (let index = 0; index < clean.length; index += 2) {
    const pair = clean.slice(index, index + 2);

    if (!HEX_BYTE.test(pair)) {
      throw new Error(`Invalid hex byte "${pair}" at offset ${index}.`);
    }

    bytes[index / 2] = Number.parseInt(pair, 16);
  }

  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  const binary = bytesToBinaryString(bytes);

  if (typeof btoa === "function") {
    return btoa(binary);
  }

  return Buffer.from(binary, "binary").toString("base64");
}

export function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, "");

  if (!BASE64_INPUT.test(input) || clean.length % 4 !== 0) {
    throw new Error("Invalid base64 input.");
  }

  try {
    const binary =
      typeof atob === "function"
        ? atob(clean)
        : Buffer.from(clean, "base64").toString("binary");

    return binaryStringToBytes(binary);
  } catch {
    throw new Error("Invalid base64 input.");
  }
}

export function bytesToEscaped(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => {
    if (byte === 10) return "\\n";
    if (byte === 13) return "\\r";
    if (byte === 9) return "\\t";
    if (byte === 92) return "\\\\";
    if (byte === 34) return '\\"';
    if (byte >= 32 && byte <= 126) return String.fromCharCode(byte);

    return `\\x${byte.toString(16).padStart(2, "0")}`;
  }).join("");
}

export function escapedToBytes(input: string): Uint8Array {
  const bytes: number[] = [];

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];

    if (char !== "\\") {
      bytes.push(char.charCodeAt(0));
      continue;
    }

    if (index === input.length - 1) {
      bytes.push(92);
      continue;
    }

    const next = input[index + 1];

    if (next === "n") {
      bytes.push(10);
      index += 1;
    } else if (next === "r") {
      bytes.push(13);
      index += 1;
    } else if (next === "t") {
      bytes.push(9);
      index += 1;
    } else if (next === "x") {
      const hex = input.slice(index + 2, index + 4);

      if (!HEX_BYTE.test(hex)) {
        throw new Error(`Invalid escape sequence: \\x${hex}`);
      }

      bytes.push(Number.parseInt(hex, 16));
      index += 3;
    } else {
      bytes.push(next.charCodeAt(0));
      index += 1;
    }
  }

  return new Uint8Array(bytes);
}

export function autoDetectInput(input: string): Exclude<InputFormat, "auto"> {
  const clean = input.trim();

  if (!clean) {
    return "hex";
  }

  const hexClean = clean.replace(/[\s:,_-]/g, "");

  if (hexClean.length % 2 === 0 && HEX_INPUT.test(clean)) {
    return "hex";
  }

  if (clean.length % 4 === 0 && BASE64_INPUT.test(clean)) {
    return "base64";
  }

  return "escaped";
}

export function parseInputBytes(input: string, format: InputFormat): Uint8Array {
  const selected =
    format === "auto" ? autoDetectInput(input) : normalizeEscapedFormat(format);

  if (selected === "hex") return hexToBytes(input);
  if (selected === "base64") return base64ToBytes(input);
  return escapedToBytes(input);
}

export function toJavascriptUint8Array(bytes: Uint8Array): string {
  return `new Uint8Array([${Array.from(bytes).join(", ")}])`;
}

export function toPythonBytesLiteral(bytes: Uint8Array): string {
  return `b"${bytesToEscaped(bytes)}"`;
}

export function toCurlBody(bytes: Uint8Array): string {
  return `curl -X POST https://example.com/api \\
  -H "Content-Type: application/octet-stream" \\
  --data-binary $'${bytesToEscaped(bytes)}'`;
}
