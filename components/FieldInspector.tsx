import type { RawField } from "@/lib/protobuf";

type FieldInspectorProps = {
  fields: RawField[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
};

export function FieldInspector({ fields, selectedPath, onSelect }: FieldInspectorProps) {
  const selected = fields.find((field) => field.path === selectedPath) ?? fields[0];

  return (
    <section className="panel flex max-h-56 min-h-44 flex-col overflow-hidden border-t-0">
      <div className="vscode-title px-3 py-2">
        <h2 className="text-xs font-medium text-[#dddddd]">Field inspector</h2>
        <p className="mt-0.5 text-[11px] text-[#7d7d7d]">Wire metadata and possible interpretations</p>
      </div>
      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="overflow-auto border-b border-[#242424] lg:border-b-0 lg:border-r">
          {fields.length === 0 ? (
            <div className="px-3 py-8 text-sm text-[#858585]">Decode bytes to inspect fields.</div>
          ) : (
            fields.map((field) => (
              <button
                key={`${field.path}-${field.offset}`}
                className={`grid w-full grid-cols-[52px_1fr] gap-3 border-b border-[#1f1f1f] px-3 py-2 text-left transition ${
                  selected?.path === field.path
                    ? "bg-[#04395e] text-white"
                    : "text-[#cccccc] hover:bg-[#1f1f1f]"
                }`}
                onClick={() => onSelect(field.path)}
              >
                <span className="font-mono text-xs text-[#858585]">#{field.fieldNumber}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium">
                    {field.fieldName ?? field.path}
                  </span>
                  <span className="mt-1 block text-[11px] text-[#858585]">{field.wireTypeName}</span>
                </span>
              </button>
            ))
          )}
        </div>
        <div className="min-w-0 overflow-auto p-4">
          {selected ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <Metric label="Path" value={selected.path} />
                <Metric label="Wire" value={`${selected.wireType} ${selected.wireTypeName}`} />
                <Metric label="Offset" value={`${selected.offset}-${selected.endOffset}`} />
                <Metric label="Schema" value={selected.schemaType ?? "raw"} />
              </div>
              <div>
                <div className="mb-2 text-[11px] font-medium uppercase text-[#858585]">
                  Raw bytes
                </div>
                <pre className="overflow-auto rounded border border-[#2a2a2a] bg-[#050505] p-3 font-mono text-xs text-[#ce9178]">
                  {selected.raw}
                </pre>
              </div>
              <div>
                <div className="mb-2 text-[11px] font-medium uppercase text-[#858585]">
                  Interpretations
                </div>
                <div className="space-y-2">
                  {selected.interpretations.map((item) => (
                    <div
                      key={item}
                      className="rounded border border-[#2a2a2a] bg-[#111] px-3 py-2 font-mono text-xs text-[#cccccc]"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-[#858585]">No field selected.</div>
          )}
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded border border-[#2a2a2a] bg-[#111] p-3">
      <div className="text-[10px] font-medium uppercase text-[#858585]">
        {label}
      </div>
      <div className="mt-2 truncate font-mono text-xs text-[#cccccc]">{value}</div>
    </div>
  );
}
