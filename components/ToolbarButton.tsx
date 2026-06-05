import type { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

type ToolbarButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  active?: boolean;
};

export function ToolbarButton({
  icon,
  active,
  className,
  children,
  ...props
}: ToolbarButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex h-7 items-center justify-center gap-1.5 rounded px-2.5 text-xs font-medium transition",
        active
          ? "vscode-button-active text-white"
          : "vscode-button text-[#cccccc] hover:text-white",
        "disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
