"use client";

import { Button } from "./Button";

export type PaginationProps = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
};

/** Provides accessible previous and next controls for one-based page numbers. */
export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages < 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3"
    >
      <Button
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <span aria-live="polite" className="text-sm text-slate-700">
        Page {page} of {totalPages}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
