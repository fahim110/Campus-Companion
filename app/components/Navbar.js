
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

  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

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

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    let active = true;

    async function loadNotifications() {
      try {
        const response = await fetch("/api/reminders?status=SENT", {
          cache: "no-store",
        });

        const result = await response.json();

        if (active && response.ok && result.success) {
          setNotifications(result.data || []);
        }
      } catch (error) {
        console.error("Notification loading failed:", error);
      }
    }

    loadNotifications();

    const interval = setInterval(loadNotifications, 60000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [user]);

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
      setNotifications([]);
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
    { label: "Portfolio", href: "/portfolio" },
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
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setShowNotifications(!showNotifications)
                  }
                  aria-label="Notifications"
                  aria-expanded={showNotifications}
                  className="relative rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                    <path d="M10 21h4" />
                  </svg>

                  {notifications.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
                      {notifications.length > 99
                        ? "99+"
                        : notifications.length}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <h3 className="font-bold text-slate-800">
                        Notifications
                      </h3>
                      <span className="text-xs text-slate-500">
                        {notifications.length} sent
                      </span>
                    </div>

                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-8 text-center text-sm text-slate-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((notification) => (
                          <div
                            key={notification.id}
                            className="border-b border-slate-100 px-4 py-3 last:border-0"
                          >
                            <p className="text-sm text-slate-800">
                              {notification.message}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {notification.sentAt
                                ? new Date(
                                    notification.sentAt
                                  ).toLocaleString()
                                : ""}
                            </p>

                            <Link
                              href="/tasks"
                              onClick={() =>
                                setShowNotifications(false)
                              }
                              className="mt-2 inline-block text-xs font-semibold text-emerald-700 hover:underline"
                            >
                              View Tasks
                            </Link>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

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
            <span className="text-xs text-slate-500">
              Checking...
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}

