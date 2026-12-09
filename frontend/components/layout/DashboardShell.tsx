"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { NAV_ITEMS } from "@/lib/nav";
import type { AuthUser, Role } from "@/lib/types/auth";

const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: "Patient",
  DOCTOR: "Doctor",
  MANAGER: "Manager",
  ADMIN: "Admin",
};

export type DashboardShellProps = {
  role: Role;
  title?: string;
  headerActions?: ReactNode;
  children: ReactNode;
};

/** Provides responsive role navigation, account details, and a page content area. */
export function DashboardShell({
  role,
  title,
  headerActions,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accountChecked, setAccountChecked] = useState(false);
  const [accountError, setAccountError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });

        if (response.status === 401) {
          setAccountChecked(true);
          return;
        }
        if (!response.ok) throw new Error("Could not load account information.");
        setUser((await response.json()) as AuthUser);
        setAccountChecked(true);
      } catch {
        if (!controller.signal.aborted) {
          setAccountError(true);
          setAccountChecked(true);
        }
      }
    }

    void loadUser();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("Could not log out.");
      router.replace("/");
    } catch {
      setLogoutError(true);
      setLoggingOut(false);
    }
  }

  const pageTitle = title ?? `${ROLE_LABELS[role]} dashboard`;
  const accountLabel = user?.displayName?.trim()
    ? user.displayName
    : accountError
      ? "Account unavailable"
      : accountChecked
        ? "Signed in"
        : "Loading account…";

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {menuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}
      <aside
        id="dashboard-navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-200 motion-reduce:transition-none lg:static lg:translate-x-0 ${
          menuOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full lg:visible"
        }`}
      >
        <div className="border-b border-slate-200 px-5 py-5">
          <Link href="/" className="text-lg font-bold tracking-tight text-blue-900">
            MediChannel
          </Link>
          <p className="mt-1 text-xs font-medium tracking-wide text-slate-500 uppercase">
            {ROLE_LABELS[role]} portal
          </p>
        </div>
        <nav aria-label={`${ROLE_LABELS[role]} navigation`} className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {NAV_ITEMS[role].map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`block rounded-md px-3 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      isActive
                        ? "bg-blue-50 text-blue-900"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              aria-controls="dashboard-navigation"
              onClick={() => setMenuOpen((isOpen) => !isOpen)}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 lg:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="size-6"
              >
                {menuOpen ? (
                  <path d="m6 6 12 12M18 6 6 18" />
                ) : (
                  <path d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
            <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900 sm:text-lg">
              {pageTitle}
            </h1>
            {headerActions && (
              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
              </div>
            )}
            <div className="hidden max-w-48 truncate text-sm text-slate-600 sm:block">
              {accountLabel}
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={loggingOut}
              onClick={handleLogout}
            >
              Log out
            </Button>
          </div>
          {(logoutError || (accountError && !user)) && (
            <p role="alert" className="px-4 pb-2 text-xs text-red-700 sm:px-6">
              {logoutError
                ? "Log out failed. Please try again."
                : "Could not load your account details."}
            </p>
          )}
        </header>
        <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
