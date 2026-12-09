import type { ReactNode } from "react";

export type EmptyStateProps = {
  icon: ReactNode;
  text: string;
  action?: ReactNode;
};

/** Describes an empty result and can include a relevant next action. */
export function EmptyState({ icon, text, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <span aria-hidden="true" className="text-3xl text-slate-400">
        {icon}
      </span>
      <p className="max-w-prose text-sm text-slate-600">{text}</p>
      {action}
    </div>
  );
}
