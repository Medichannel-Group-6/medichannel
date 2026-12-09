type NumbersLeftProps = {
  value: number;
};

/** Displays the current static number of appointment slots remaining. */
export function NumbersLeft({ value }: NumbersLeftProps) {
  return (
    <div
      aria-label={`${value} appointment ${value === 1 ? "number" : "numbers"} left`}
      className="rounded-xl border border-teal-200 bg-teal-50 p-4"
    >
      <p className="text-sm font-medium text-teal-900">Numbers left</p>
      <p className="mt-1 text-2xl font-bold text-teal-950">{value}</p>
    </div>
  );
}
