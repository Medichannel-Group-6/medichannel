export type SpinnerProps = {
  label?: string;
  size?: "sm" | "md" | "lg";
};

const SIZE_CLASSES: Record<NonNullable<SpinnerProps["size"]>, string> = {
  sm: "size-4 border-2",
  md: "size-6 border-2",
  lg: "size-10 border-4",
};

/** Announces loading status while showing a reduced-motion-aware spinner. */
export function Spinner({ label = "Loading", size = "md" }: SpinnerProps) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm">
      <span
        aria-hidden="true"
        className={`${SIZE_CLASSES[size]} animate-spin rounded-full border-blue-700 border-r-transparent motion-reduce:animate-none`}
      />
      <span>{label}</span>
    </span>
  );
}
