
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import LineIcon from "@/components/LineIcon";
import UserAvatar from "@/components/UserAvatar";
import NotificationsMenu from "@/components/NotificationsMenu";

const DEFAULT_NAV_ITEMS = [
  { label: "Dashboard", href: "/" },
  {
    label: "Academic resources",
    children: [
      { label: "Browse resources", href: "/?tab=browse" },
      { label: "Upload a resource", href: "/?tab=upload" },
      { label: "Uploads", href: "/?tab=my-resources&view=uploads" },
      { label: "Saved resources", href: "/?tab=my-resources&view=bookmarks" },
      { label: "Saved books", href: "/?tab=my-resources&view=saved" },
    ],
  },
  {
    label: "Tutoring",
    children: [
      { label: "Find a tutor", href: "/tutoring" },
      { label: "Requests", href: "/tutoring/requests" },
      { label: "Tutor profile", href: "/tutoring/profile" },
      { label: "Open discussions", href: "/discussions" },
    ],
  },
  {
    label: "Planning and portfolio",
    children: [
      { label: "Tasks", href: "/tasks" },
      { label: "Calendar", href: "/calendar" },
      { label: "Portfolio", href: "/portfolio" },
    ],
  },
  {
    label: "Opportunities",
    children: [
      { label: "Discover opportunities", href: "/?tab=opportunities" },
      { label: "Saved opportunities", href: "/?tab=saved-opportunities" },
    ],
  },
];

// Navbar Content
function PeerNavbarContent({
  navItems = DEFAULT_NAV_ITEMS,
  user: providedUser,
  onLogout,
  profileHref = null,
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const isControlled = providedUser !== undefined;
  const [sessionUser, setSessionUser] = useState(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [openNavMenu, setOpenNavMenu] = useState(null);
  const accountMenuRef = useRef(null);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    function closeOnOutsideClick(event) {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);
  useEffect(() => {
    if (!openNavMenu) return undefined;
    function closeOnOutsideClick(event) {
      if (!event.target.closest("[data-nav-dropdown]")) setOpenNavMenu(null);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setOpenNavMenu(null);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openNavMenu]);
  const user = isControlled ? providedUser : sessionUser;
  const initials = (user?.name || "Student").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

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
                const hasChildren = Array.isArray(item.children);
                const isDashboardLink = item.label === "Dashboard" && item.href === "/";
                const isRouteActive = item.href
                  ? pathname === item.href ||
                    (item.href !== "/" && pathname.startsWith(`${item.href}/`))
                  : false;
                const childActive = hasChildren && item.children.some((child) => {
                  const childUrl = new URL(child.href, "http://local.invalid");
                  return pathname === childUrl.pathname &&
                    (childUrl.searchParams.get("tab") === null || childUrl.searchParams.get("tab") === searchParams.get("tab")) &&
                    (childUrl.searchParams.get("view") === null || childUrl.searchParams.get("view") === searchParams.get("view"));
                });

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
                  item.active ??
                  (isDashboardLink
                    ? isRouteActive && !searchParams.get("tab")
                    : childActive || (isRouteActive && !hasMoreSpecificMatch));

                const className = `flex min-h-[48px] items-center border-b-2 px-2 text-xs sm:px-3 sm:text-sm ${
                  active
                    ? "border-[#285d49] font-semibold text-[#285d49]"
                    : "border-transparent text-[#65716b] hover:text-[#285d49]"
                }`;

                if (hasChildren) {
                  return (
                    <div key={item.label} data-nav-dropdown className="relative">
                      <button type="button" aria-haspopup="menu" aria-expanded={openNavMenu === item.label} onClick={() => setOpenNavMenu((current) => current === item.label ? null : item.label)} className={`${className} gap-1`}>
                        {item.label}
                        <svg aria-hidden="true" className={`h-3.5 w-3.5 transition-transform ${openNavMenu === item.label ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.09 1.032l-4.25 4.5a.75.75 0 01-1.09 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" /></svg>
                      </button>
                      {openNavMenu === item.label && <div role="menu" className="absolute left-0 top-full z-50 mt-1 w-56 rounded-xl border border-[#e5e5dc] bg-white p-1.5 shadow-lg">
                        {item.children.map((child) => <Link key={child.href} role="menuitem" href={child.href} onClick={() => setOpenNavMenu(null)} className="block rounded-lg px-3 py-2.5 text-sm text-[#34483b] hover:bg-[#f3f6f1] hover:text-[#285d49]">{child.label}</Link>)}
                      </div>}
                    </div>
                  );
                }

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
            <NotificationsMenu />
            {user.role === "STUDENT" ? (
              <div className="relative" ref={accountMenuRef}>
                <button type="button" aria-expanded={accountMenuOpen} aria-haspopup="menu" onClick={() => setAccountMenuOpen((open) => !open)} className={`flex min-w-0 items-center gap-2.5 rounded-full border px-2.5 py-1.5 text-sm transition ${accountMenuOpen ? "border-[#b7cbbd] bg-[#f1f6f1] shadow-sm" : "border-transparent hover:border-[#e5e5dc] hover:bg-[#f7f7f2]"}`}>
                  <UserAvatar name={user.name} src={user.avatarUrl} className="h-9 w-9 text-sm" imageClassName="border-2 border-white shadow-sm" />
                  <span className="max-w-36 truncate font-semibold text-[#25382e]">{user.name}</span><svg aria-hidden="true" className={`h-4 w-4 text-[#718078] transition-transform ${accountMenuOpen ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.09 1.032l-4.25 4.5a.75.75 0 01-1.09 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" /></svg>
                </button>
                {accountMenuOpen && <div role="menu" className="absolute right-0 top-full z-50 mt-3 w-60 overflow-hidden rounded-2xl border border-[#e4e9e2] bg-white p-1.5 shadow-[0_14px_40px_-12px_rgba(26,47,34,0.28)]">
                  <div className="flex items-center gap-3 rounded-xl bg-[#f4f7f2] px-3 py-3"><UserAvatar name={user.name} src={user.avatarUrl} className="h-10 w-10 text-sm" /><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#263a2f]">{user.name}</p><p className="truncate text-xs text-[#718078]">{user.email}</p></div></div>
                  <div className="my-1.5 h-px bg-[#edf0eb]" />
                  <Link role="menuitem" href={profileHref || "/profile"} onClick={() => setAccountMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#34483b] transition hover:bg-[#f3f6f1]"><LineIcon name="user" /><span>My profile</span></Link>
                  <button role="menuitem" type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#9b4141] transition hover:bg-[#fff3f1]"><LineIcon name="logout" /><span>Sign out</span></button>
                </div>}
              </div>
            ) : <span className="hidden max-w-36 truncate text-sm text-[#303831] md:block">{user.name}</span>}
            {user.role !== "STUDENT" && <button type="button" onClick={handleLogout} className="flex items-center gap-2 rounded-lg border border-[#e5e5dc] px-3 py-2 text-sm font-semibold text-[#285d49] hover:bg-[#f3f3ea]"><LineIcon name="logout" />Sign out</button>}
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
