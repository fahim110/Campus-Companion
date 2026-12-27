"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import LineIcon from "@/components/LineIcon";

export default function NotificationsMenu() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/reminders?status=SENT", { cache: "no-store" });
        const result = await response.json();
        if (active && response.ok && result.success) setNotifications(result.data || []);
      } catch (error) {
        console.error("Notification loading failed:", error);
      }
    }
    load();
    const interval = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  return (
    <div className="relative">
      <button type="button" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen(!open)} className="relative rounded-lg border border-[#e5e5dc] p-2 text-[#285d49] hover:bg-[#f3f3ea]">
        <LineIcon name="bell" />
        {notifications.length > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#285d49] px-1.5 text-xs text-white">{notifications.length > 99 ? "99+" : notifications.length}</span>}
      </button>
      {open && <div className="absolute right-0 z-50 mt-2 w-80 max-w-[85vw] rounded-2xl border border-[#e5e5dc] bg-white p-4 shadow-lg">
        <h2 className="font-semibold text-[#285d49]">Notifications</h2>
        {notifications.length === 0 ? <p className="py-4 text-sm text-slate-600">No notifications yet.</p> :
          <ul className="max-h-80 divide-y divide-[#e5e5dc] overflow-y-auto">
            {notifications.map((item) => <li key={item.id} className="py-3 text-sm text-slate-700">
              <p>{item.message}</p>
              {item.sentAt && <p className="mt-1 text-xs text-slate-500">{new Date(item.sentAt).toLocaleString()}</p>}
              <Link href="/tasks" onClick={() => setOpen(false)} className="mt-1 inline-block font-semibold text-[#285d49] hover:underline">View tasks</Link>
            </li>)}
          </ul>}
      </div>}
    </div>
  );
}
