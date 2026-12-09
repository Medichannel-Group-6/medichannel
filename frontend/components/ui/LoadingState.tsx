import { Spinner } from "./Spinner";

export type LoadingStateProps = {
  message?: string;
};

/** A centered loading state for page sections and data views. */
export function LoadingState({ message = "Loading…" }: LoadingStateProps) {
  return (
    <div className="flex min-h-32 items-center justify-center p-6">
      <Spinner label={message} />
    </div>
  );
}
