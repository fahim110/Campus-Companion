
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const DEFAULT_NAV_ITEMS = [
  { label: "Browse", href: "/" },
  { label: "Discover Opportunities", href: "/" },
  { label: "Saved Opportunities", href: "/" },
  { label: "Upload", href: "/" },
  { label: "My Resources", href: "/" },
  { label: "Discussions", href: "/discussions" },
  { label: "Find a tutor", href: "/tutoring" },
  { label: "My requests", href: "/tutoring/requests" },
  { label: "My tutor profile", href: "/tutoring/profile" },
];

// Navbar Content
function PeerNavbarContent({
  navItems = DEFAULT_NAV_ITEMS,
  user: providedUser,
  onLogout,
  profileHref = "/tutoring/profile",
  searchValue,
  onSearchChange,
  onSearchSubmit,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isControlled = providedUser !== undefined;
  const [sessionUser, setSessionUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const user = isControlled ? providedUser : sessionUser;

  // Check User Session
  useEffect(() => {
    if (isControlled) return undefined;

    let isCurrent = true;

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = await response.json();

        if (isCurrent && response.ok) setSessionUser(data.user);
      } catch (error) {
        console.error("Unable to load user:", error);
      }
    }

    checkSession();

    return () => {
      isCurrent = false;
    };
  }, [isControlled]);

  // Logout
  async function handleLogout() {
    if (onLogout) {
      await onLogout();
      setMenuOpen(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (response.ok) router.push("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((part) => part[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  return (
    <header className="sticky top-0 z-50 border-b border-[#e5e5dc] bg-white">
      <div className="mx-auto flex min-h-[64px] w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-6">
          <Link
            href="/"
            className="shrink-0 text-center text-lg font-extrabold leading-5 text-[#00634c] sm:text-xl"
          >
            Campus
            <br />
            Companion
          </Link>

          {user && navItems.length ? (
            <nav
              aria-label="Main navigation"
              className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-2"
            >
              {navItems.map((item) => {
                const isRouteActive = item.href
                  ? pathname === item.href ||
                    (item.href !== "/" && pathname.startsWith(`${item.href}/`))
                  : false;

                const hasMoreSpecificMatch = navItems.some(
                  (otherItem) =>
                    otherItem.href &&
                    otherItem.href !== item.href &&
                    item.href !== "/" &&
                    otherItem.href.startsWith(`${item.href}/`) &&
                    (pathname === otherItem.href ||
                      pathname.startsWith(`${otherItem.href}/`))
                );

                const active =
                  item.active ?? (isRouteActive && !hasMoreSpecificMatch);

                const className = `flex min-h-[48px] items-center border-b-2 px-2 text-xs sm:px-3 sm:text-sm ${
                  active
                    ? "border-[#285d49] font-semibold text-[#285d49]"
                    : "border-transparent text-[#65716b] hover:text-[#285d49]"
                }`;

                return item.onClick ? (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className={className}
                  >
                    {item.label}
                  </button>
                ) : (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={className}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </div>

        {user ? (
          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-4">
            {onSearchSubmit ? (
              <form
                className="flex w-36 sm:w-52 lg:w-72"
                onSubmit={onSearchSubmit}
              >
                <input
                  className="w-full rounded-full border border-transparent bg-[#f2f0e8] px-3 py-2 text-xs outline-none focus:border-emerald-600 sm:px-4 sm:text-sm"
                  aria-label="Search resources"
                  placeholder="Search notes, books, lectures…"
                  value={searchValue}
                  onChange={onSearchChange}
                />
              </form>
            ) : null}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                className="flex items-center gap-2 text-sm text-[#303831]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e8eee6] text-xs font-semibold text-[#285d49]">
                  {initials}
                </span>
                <span className="hidden max-w-36 truncate sm:block">
                  {user.name}
                </span>
                <span className="text-xs">⌄</span>
              </button>

              {menuOpen ? (
                <div className="absolute right-0 mt-3 w-48 rounded-xl border border-[#e5e5dc] bg-white p-2 shadow-lg">
                  {profileHref ? (
                    <Link
                      href={profileHref}
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-lg px-3 py-2 text-sm hover:bg-[#f3f3ea]"
                    >
                      My tutor profile
                    </Link>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}

// Shared Navbar with Suspense
export default function PeerNavbar(props) {
  return (
    <Suspense
      fallback={
        <header className="sticky top-0 z-50 min-h-[64px] border-b border-[#e5e5dc] bg-white" />
      }
    >
      <PeerNavbarContent {...props} />
    </Suspense>
  );
}
