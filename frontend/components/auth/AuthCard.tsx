import type { ReactNode } from "react";

import { Card } from "@/components/ui/Card";

type AuthCardProps = {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
};

/** Centred card used by the sign-in, sign-up and change-password pages. */
export function AuthCard({ title, description, children, footer, wide = false }: AuthCardProps) {
  return (
    <div className="flex w-full justify-center px-4 py-10 sm:py-16">
      <div className={`w-full ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <Card>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          {description && <p className="mt-2 text-sm text-slate-600">{description}</p>}
          <div className="mt-6">{children}</div>
        </Card>
        {footer && <div className="mt-4 text-center text-sm text-slate-600">{footer}</div>}
      </div>
    </div>
  );
}
