
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import LineIcon from "@/components/LineIcon";

const DEFAULT_NAV_ITEMS = [
  { label: "Dashboard", href: "/" },
];

// Navbar Content
function PeerNavbarContent({
  navItems = DEFAULT_NAV_ITEMS,
  user: providedUser,
  onLogout,
  profileHref = null,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isControlled = providedUser !== undefined;
  const [sessionUser, setSessionUser] = useState(null);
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
            {profileHref ? (
              <Link href={profileHref} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#285d49] hover:bg-[#f3f3ea]"><LineIcon name="user" />Profile</Link>
            ) : (
              <button type="button" disabled title="Profile is coming soon" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#285d49] disabled:opacity-70"><LineIcon name="user" />Profile</button>
            )}
            <span className="hidden max-w-36 truncate text-sm text-[#303831] md:block">{user.name}</span>
            <button type="button" onClick={handleLogout} className="flex items-center gap-2 rounded-lg border border-[#e5e5dc] px-3 py-2 text-sm font-semibold text-[#285d49] hover:bg-[#f3f3ea]"><LineIcon name="logout" />Sign out</button>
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
