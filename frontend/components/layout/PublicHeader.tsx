"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ROLE_HOME, type AuthUser } from "@/lib/types/auth";

/** Site header with public links, account actions, and a mobile menu. */
export function PublicHeader() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountError, setAccountError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });

        if (response.status === 401) return;
        if (!response.ok) throw new Error("Could not check the account.");
        setUser((await response.json()) as AuthUser);
      } catch {
        if (!controller.signal.aborted) setAccountError(true);
      }
    }

    void loadUser();
    return () => controller.abort();
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="relative z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 text-lg font-bold tracking-tight text-blue-900"
          onClick={closeMenu}
        >
          MediChannel
        </Link>

        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
          className="inline-flex size-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 md:hidden"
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

        <nav
          id="public-navigation"
          aria-label="Main navigation"
          className={`absolute inset-x-0 top-full border-b border-slate-200 bg-white p-4 shadow-md md:static md:flex md:items-center md:gap-8 md:border-0 md:bg-transparent md:p-0 md:shadow-none ${
            menuOpen ? "block" : "hidden"
          }`}
        >
          <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-6">
            <Link
              href="/doctors"
              onClick={closeMenu}
              className="rounded px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-blue-800 md:px-0 md:py-1 md:hover:bg-transparent"
            >
              Doctors
            </Link>
            <Link
              href="/notices"
              onClick={closeMenu}
              className="rounded px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-blue-800 md:px-0 md:py-1 md:hover:bg-transparent"
            >
              Notices
            </Link>
          </div>
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-200 pt-3 md:mt-0 md:flex-row md:items-center md:border-0 md:pt-0">
            {accountError && (
              <span role="status" className="px-3 text-xs text-amber-800">
                Account status is unavailable.
              </span>
            )}
            {user ? (
              <Link
                href={ROLE_HOME[user.role]}
                onClick={closeMenu}
                className="rounded px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 md:py-1"
              >
                My dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="rounded px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 md:py-1"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={closeMenu}
                  className="rounded bg-blue-700 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
