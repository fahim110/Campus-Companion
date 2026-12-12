
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function PeerNavbar() {
  const pathname = usePathname();

  const [user, setUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Check User Session
  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (response.ok) {
          setUser(data.user);
        }
      } catch (error) {
        console.error("Unable to load user:", error);
      }
    }

    checkSession();
  }, []);

  // Logout
  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (response.ok) {
        window.location.href = "/";
      }
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  // Navigation Links
  const navLinks = [
    { label: "Find a tutor", href: "/tutoring" },
    { label: "My requests", href: "/tutoring/requests" },
    { label: "My tutor profile", href: "/tutoring/profile" },
  ];

  // User Initials
  const initials = user?.name
    ? user.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()
    : "U";

  return (
    <header className="sticky top-0 z-50 border-b border-[#e5e5dc] bg-white">

      {/* Navbar Container */}
      <div className="mx-auto flex min-h-[54px] max-w-[1540px] items-center px-5">

        {/* Logo */}
        <Link
          href="/"
          className="text-center text-xl font-extrabold leading-5 text-[#00634c]"
        >
          Campus
          <br />
          Companion
        </Link>

        {/* Navigation Links */}
        <nav className="ml-10 flex h-[54px] items-center gap-1 sm:gap-4">
          {navLinks.map((link) => {
            const active = pathname === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex h-full items-center border-b-2 px-3 text-xs sm:text-sm ${
                  active
                    ? "border-[#285d49] font-semibold text-[#285d49]"
                    : "border-transparent text-[#858585] hover:text-[#285d49]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* User Menu */}
        <div className="relative ml-auto">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex items-center gap-2 text-sm text-[#303831]"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e8eee6] text-xs font-semibold text-[#285d49]">
              {initials}
            </div>

            <span className="hidden sm:block">
              {user?.name || "Student"}
            </span>

            <span className="text-xs">⌄</span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-3 w-44 rounded-xl border border-[#e5e5dc] bg-white p-2 shadow-lg">
              <Link
                href="/tutoring/profile"
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm hover:bg-[#f3f3ea]"
              >
                My tutor profile
              </Link>

              <button
                onClick={handleLogout}
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
              >
                Sign out
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
