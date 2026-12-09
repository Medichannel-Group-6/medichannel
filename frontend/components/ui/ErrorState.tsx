import { Button } from "./Button";

export type ErrorStateProps = {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
};

/** Explains a failed operation and provides an explicit retry action. */
export function ErrorState({
  message,
  onRetry,
  retryLabel = "Try again",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm">{message}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
}
