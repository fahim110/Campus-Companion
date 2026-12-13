
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        const result = await response.json();

        if (response.ok && result.success) {
          setUser(result.user);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Navbar session check failed:", error);
        setUser(null);
      } finally {
        setChecking(false);
      }
    }

    loadUser();
  }, [pathname]);

  async function handleLogout() {
    try {
      setLoggingOut(true);

      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Logout failed.");
      }

      setUser(null);
      router.replace("/");
      router.refresh();
    } catch (error) {
      alert(error.message);
      setLoggingOut(false);
    }
  }

  const links = [
    { label: "Browse", href: "/" },
    { label: "My Tasks", href: "/tasks" },
    { label: "Calendar", href: "/calendar" },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="text-lg font-extrabold leading-tight text-emerald-800"
        >
          Campus Companion
        </Link>

        <nav
          aria-label="Main navigation"
          className="order-3 flex w-full gap-1 border-t border-slate-100 pt-2 sm:order-none sm:w-auto sm:border-0 sm:pt-0"
        >
          {links.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`border-b-2 px-3 py-2 text-sm font-semibold ${
                  active
                    ? "border-emerald-700 text-emerald-800"
                    : "border-transparent text-slate-700 hover:text-emerald-800"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-slate-500">
                  {user.role?.toLowerCase()}
                </p>
              </div>

              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
              >
                {loggingOut ? "Signing out..." : "Sign out"}
              </button>
            </>
          ) : checking ? (
            <span className="text-xs text-slate-500">Checking...</span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
