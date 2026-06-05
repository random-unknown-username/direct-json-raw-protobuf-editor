"use client";

import { useMemo, useRef, useState } from "react";
import {
  Binary,
  Clipboard,
  Copy,
  Eraser,
  FileCode2,
  Play,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { EditorPanel } from "@/components/EditorPanel";
import { FieldInspector } from "@/components/FieldInspector";
import { Header } from "@/components/Header";
import { ToolbarButton } from "@/components/ToolbarButton";
import {
  bytesToBase64,
  bytesToEscaped,
  bytesToHex,
  type InputFormat,
  parseInputBytes,
  toCurlBody,
  toJavascriptUint8Array,
  toPythonBytesLiteral,
} from "@/lib/bytes";
import {
  decodeRawProtobuf,
  encodeJsonToProtobuf,
  parseProtoSchema,
  type RawField,
} from "@/lib/protobuf";
import { buildSample } from "@/lib/sample";

type OutputFormat = "hex" | "base64" | "curl" | "python" | "js";

const sample = buildSample();
const sampleDecoded = decodeRawProtobuf(sample.bytes);

export default function Home() {
  const [inputFormat, setInputFormat] = useState<InputFormat>("hex");
  const [input, setInput] = useState(sample.hex);
  const [jsonText, setJsonText] = useState(sample.json);
  const [schemaText, setSchemaText] = useState("");
  const [outputBytes, setOutputBytes] = useState<Uint8Array>(sample.bytes);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("hex");
  const [fields, setFields] = useState<RawField[]>(sampleDecoded.fields);
  const [selectedField, setSelectedField] = useState<string | null>(
    sampleDecoded.fields[0]?.path ?? null,
  );
  const [status, setStatus] = useState("Loaded sample payload.");
  const [error, setError] = useState<string | null>(null);
  const schemaFileRef = useRef<HTMLInputElement | null>(null);

  const schema = useMemo(() => {
    const trimmed = schemaText.trim();
    return trimmed ? parseProtoSchema(trimmed) : undefined;
  }, [schemaText]);

  const outputText = useMemo(() => {
    if (outputFormat === "hex") return bytesToHex(outputBytes);
    if (outputFormat === "base64") return bytesToBase64(outputBytes);
    if (outputFormat === "curl") return toCurlBody(outputBytes);
    if (outputFormat === "python") return toPythonBytesLiteral(outputBytes);
    return toJavascriptUint8Array(outputBytes);
  }, [outputBytes, outputFormat]);

  function showResult(message: string) {
    setError(null);
    setStatus(message);
  }

  function showError(next: unknown) {
    setError(next instanceof Error ? next.message : String(next));
  }

  function decodeInput() {
    try {
      const bytes = parseInputBytes(input, inputFormat);
      const decoded = decodeRawProtobuf(bytes, schema);
      setJsonText(JSON.stringify(decoded.json, null, 2));
      setOutputBytes(bytes);
      setFields(decoded.fields);
      setSelectedField(decoded.fields[0]?.path ?? null);
      showResult(`Decoded ${bytes.length} bytes into ${decoded.fields.length} fields.`);
    } catch (next) {
      showError(next);
    }
  }

  function encodeJson() {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const bytes = encodeJsonToProtobuf(parsed, schema);
      const decoded = decodeRawProtobuf(bytes, schema);
      setOutputBytes(bytes);
      setInput(formatInput(bytes, inputFormat));
      setFields(decoded.fields);
      setSelectedField(decoded.fields[0]?.path ?? null);
      showResult(`Encoded ${bytes.length} bytes from editable JSON.`);
    } catch (next) {
      showError(next);
    }
  }

  function formatJson() {
    try {
      setJsonText(JSON.stringify(JSON.parse(jsonText), null, 2));
      showResult("Formatted decoded JSON.");
    } catch (next) {
      showError(next);
    }
  }

  function clearAll() {
    setInput("");
    setJsonText("{\n  \n}");
    setSchemaText("");
    setOutputBytes(new Uint8Array());
    setFields([]);
    setSelectedField(null);
    showResult("Cleared workspace.");
  }

  function loadSample(withSchema = false) {
    setInputFormat("hex");
    setInput(sample.hex);
    setJsonText(sample.json);
    setSchemaText(withSchema ? sample.schema : "");
    setOutputBytes(sample.bytes);
    const decoded = decodeRawProtobuf(sample.bytes, withSchema ? parseProtoSchema(sample.schema) : undefined);
    setFields(decoded.fields);
    setSelectedField(decoded.fields[0]?.path ?? null);
    showResult(withSchema ? "Loaded sample with .proto hints." : "Loaded raw schemaless sample.");
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showResult(`Copied ${label}.`);
    } catch (next) {
      showError(next);
    }
  }

  async function loadSchemaFile(file: File | null) {
    if (!file) return;
    try {
      setSchemaText(await file.text());
      showResult(`Loaded schema file ${file.name}.`);
    } catch (next) {
      showError(next);
    }
  }

  return (
    <main className="vscode-shell flex h-screen flex-col overflow-hidden">
      <Header />
      <div className="flex min-h-0 flex-1 flex-col">
        <section className="vscode-editor flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="vscode-title flex min-h-10 flex-wrap items-center justify-between gap-2 px-3">
            <div className="flex items-center gap-1.5">
              <ToolbarButton icon={<Play size={14} />} onClick={decodeInput}>Decode</ToolbarButton>
              <ToolbarButton icon={<Binary size={14} />} onClick={encodeJson}>Encode</ToolbarButton>
              <ToolbarButton icon={<Wand2 size={14} />} onClick={formatJson}>Format</ToolbarButton>
              <ToolbarButton icon={<Eraser size={14} />} onClick={clearAll}>Clear</ToolbarButton>
              <ToolbarButton icon={<Sparkles size={14} />} onClick={() => loadSample(false)}>Sample</ToolbarButton>
            </div>
            <div className="truncate text-xs">
              {error ? <span className="text-[#f48771]">{error}</span> : <span className="text-[#89d185]">{status}</span>}
            </div>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-px bg-[#242424] p-px">
            <EditorPanel title="input.bytes" value={input} language="text" onChange={setInput} height="100%" actions={<InputActions inputFormat={inputFormat} setInputFormat={setInputFormat} copy={() => copyText(input, "input")} />} />
            <EditorPanel title="decoded.json" value={jsonText} language="json" onChange={setJsonText} height="100%" actions={<ToolbarButton icon={<Copy size={14} />} onClick={() => copyText(jsonText, "JSON")}>Copy</ToolbarButton>} />
            <EditorPanel title="output.raw" value={outputText} language={outputFormat === "js" ? "javascript" : outputFormat === "python" ? "python" : "text"} readOnly height="100%" actions={<OutputActions outputFormat={outputFormat} setOutputFormat={setOutputFormat} copy={() => copyText(outputText, "output")} />} />
            <EditorPanel title="schema.proto" value={schemaText} language="protobuf" onChange={setSchemaText} height="100%" actions={<SchemaActions schemaFileRef={schemaFileRef} loadSchemaFile={loadSchemaFile} load={() => setSchemaText(sample.schema)} clear={() => setSchemaText("")} />} />
          </div>
        </section>
        <FieldInspector fields={fields} selectedPath={selectedField} onSelect={setSelectedField} />
      </div>
    </main>
  );
}

function formatInput(bytes: Uint8Array, format: InputFormat) {
  if (format === "base64") return bytesToBase64(bytes);
  if (format === "escaped" || format === "excaped") return bytesToEscaped(bytes);
  return bytesToHex(bytes);
}

function InputActions({
  inputFormat,
  setInputFormat,
  copy,
}: {
  inputFormat: InputFormat;
  setInputFormat: (format: InputFormat) => void;
  copy: () => void;
}) {
  return (
    <>
      {(["auto", "hex", "base64", "escaped"] as InputFormat[]).map((format) => (
        <ToolbarButton key={format} active={inputFormat === format} onClick={() => setInputFormat(format)}>
          {format}
        </ToolbarButton>
      ))}
      <ToolbarButton icon={<Copy size={14} />} onClick={copy}>Copy</ToolbarButton>
    </>
  );
}

function OutputActions({
  outputFormat,
  setOutputFormat,
  copy,
}: {
  outputFormat: OutputFormat;
  setOutputFormat: (format: OutputFormat) => void;
  copy: () => void;
}) {
  return (
    <>
      {(["hex", "base64", "curl", "python", "js"] as OutputFormat[]).map((format) => (
        <ToolbarButton key={format} active={outputFormat === format} onClick={() => setOutputFormat(format)}>
          {format}
        </ToolbarButton>
      ))}
      <ToolbarButton icon={<Clipboard size={14} />} onClick={copy}>Copy</ToolbarButton>
    </>
  );
}

function SchemaActions({
  schemaFileRef,
  loadSchemaFile,
  load,
  clear,
}: {
  schemaFileRef: React.RefObject<HTMLInputElement | null>;
  loadSchemaFile: (file: File | null) => void;
  load: () => void;
  clear: () => void;
}) {
  return (
    <>
      <input
        ref={schemaFileRef}
        className="hidden"
        type="file"
        accept=".proto,text/plain"
        onChange={(event) => loadSchemaFile(event.target.files?.[0] ?? null)}
      />
      <ToolbarButton icon={<FileCode2 size={14} />} onClick={() => schemaFileRef.current?.click()}>Upload</ToolbarButton>
      <ToolbarButton icon={<FileCode2 size={14} />} onClick={load}>Load</ToolbarButton>
      <ToolbarButton icon={<RotateCcw size={14} />} onClick={clear}>Raw</ToolbarButton>
    </>
  );
}
