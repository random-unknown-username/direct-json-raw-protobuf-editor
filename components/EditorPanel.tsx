import Editor from "@monaco-editor/react";
import clsx from "clsx";
import type { ReactNode } from "react";

type EditorPanelProps = {
  title: string;
  subtitle?: string;
  value: string;
  language: string;
  onChange?: (value: string) => void;
  actions?: ReactNode;
  height?: string;
  readOnly?: boolean;
  className?: string;
};

export function EditorPanel({
  title,
  subtitle,
  value,
  language,
  onChange,
  actions,
  height = "360px",
  readOnly,
  className,
}: EditorPanelProps) {
  return (
    <section className={clsx("panel overflow-hidden", className)}>
      <div className="vscode-title flex min-h-10 items-center justify-between gap-3 px-3 py-1.5">
        <div className="min-w-0">
          <h2 className="truncate text-xs font-medium text-[#dddddd]">{title}</h2>
          {subtitle ? <p className="mt-0.5 truncate text-[11px] text-[#7d7d7d]">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">{actions}</div>
      </div>
      <Editor
        height={height}
        language={language}
        theme="vs-dark"
        value={value}
        onChange={(next) => onChange?.(next ?? "")}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          fontLigatures: true,
          fontFamily:
            "'Cascadia Code', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
          lineNumbersMinChars: 3,
          scrollBeyondLastLine: false,
          wordWrap: "on",
          padding: { top: 14, bottom: 14 },
          automaticLayout: true,
          tabSize: 2,
        }}
      />
    </section>
  );
}
