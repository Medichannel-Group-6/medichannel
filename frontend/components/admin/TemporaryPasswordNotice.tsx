"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

type TemporaryPasswordNoticeProps = {
  accountLabel: string;
  password: string;
};

/** Shows a temporary password once. It is kept only in component state, never stored. */
export function TemporaryPasswordNotice({ accountLabel, password }: TemporaryPasswordNoticeProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Alert variant="warning">
      <p className="font-medium">Temporary password for {accountLabel}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <code className="rounded border border-amber-300 bg-white px-3 py-2 font-mono text-base tracking-wide break-all text-slate-900">
          {password}
        </code>
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="mt-3">
        Give it to the staff member in person. It is shown only once, and they must change it the first
        time they sign in.
      </p>
    </Alert>
  );
}
