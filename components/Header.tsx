export function Header() {
  return (
    <header className="border-b border-[#242424] bg-[#0b0b0b] px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-sm font-semibold text-[#f2f2f2]">
            Direct JSON ↔ Raw Protobuf Editor
          </h1>
          <p className="mt-1 text-xs text-[#858585]">
            Schemaless decode, edit, and re-encode raw protobuf bytes.
          </p>
        </div>
        <div className="hidden items-center gap-2 text-xs text-[#858585] sm:flex">
          <span className="rounded border border-[#343434] px-2 py-1">raw first</span>
          <span className="rounded border border-[#343434] px-2 py-1">schema optional</span>
        </div>
      </div>
    </header>
  );
}
