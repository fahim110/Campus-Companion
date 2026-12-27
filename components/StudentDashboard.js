"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

function formatWhen(value) {
  if (!value) return "No date set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No date set";
  return date.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function StudentDashboard({ user }) {
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/tasks", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/calendar", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([taskResult, calendarResult]) => {
      if (!active) return;
      if (!taskResult.success || !calendarResult.success) throw new Error("Could not load your personal overview.");
      setTasks(taskResult.data || []);
      setEvents(calendarResult.data || []);
      setState("ready");
    }).catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, []);

  const pending = useMemo(() => tasks.filter((task) => task.status !== "DONE"), [tasks]);
  const completed = useMemo(() => tasks.filter((task) => task.status === "DONE"), [tasks]);
  const upcoming = useMemo(() => events.filter((event) => new Date(event.startsAt) >= new Date()).slice(0, 4), [events]);

  return <section className="mx-auto w-full max-w-6xl py-2 sm:py-5" aria-labelledby="dashboard-heading">
    <div className="mb-7"><p className="text-sm font-semibold uppercase tracking-widest text-emerald-800">Your campus space</p><h1 id="dashboard-heading" className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h1><p className="mt-2 text-slate-600">Welcome, {user.name}. Here’s a clear view of what’s on your plate.</p></div>
    {state === "loading" ? <div className="rounded-2xl bg-white p-6 text-sm text-slate-500">Loading your tasks and schedule…</div> : state === "error" ? <div role="alert" className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-700">Could not load your personal overview right now. Open Tasks or Calendar to see your information.</div> : <>
      <div className="mb-5 grid gap-4 sm:grid-cols-3"><article className="rounded-2xl border border-[#e1e5dc] bg-white p-5"><p className="text-sm text-slate-600">Tasks to do</p><p className="mt-2 text-3xl font-bold text-emerald-900">{pending.length}</p><Link className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline" href="/tasks">Open tasks</Link></article><article className="rounded-2xl border border-[#e1e5dc] bg-white p-5"><p className="text-sm text-slate-600">Completed tasks</p><p className="mt-2 text-3xl font-bold text-emerald-900">{completed.length}</p><Link className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline" href="/tasks">Review progress</Link></article><article className="rounded-2xl border border-[#e1e5dc] bg-white p-5"><p className="text-sm text-slate-600">Upcoming items</p><p className="mt-2 text-3xl font-bold text-emerald-900">{upcoming.length}</p><Link className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline" href="/calendar">Open calendar</Link></article></div>
      <div className="grid gap-5 lg:grid-cols-2"><section className="rounded-2xl border border-[#e1e5dc] bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold text-emerald-800">Your work</p><h2 className="mt-1 text-xl font-bold">Pending tasks</h2></div><Link href="/tasks" className="text-sm font-semibold text-emerald-800 underline">View all</Link></div>{pending.length ? <ul className="mt-4 divide-y divide-slate-100">{pending.slice(0, 5).map((task) => <li key={task.id} className="flex items-start justify-between gap-4 py-3"><div><p className="font-semibold">{task.title}</p><p className="mt-1 text-sm text-slate-500">{task.course?.code || "Personal task"} · Due {formatWhen(task.dueAt)}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900">{task.status === "IN_PROGRESS" ? "In progress" : "To do"}</span></li>)}</ul> : <p className="mt-4 rounded-xl bg-[#f7f7f3] p-4 text-sm text-slate-600">You’re all caught up. Add a task whenever you have something to plan.</p>}</section><section className="rounded-2xl border border-[#e1e5dc] bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold text-emerald-800">Coming up</p><h2 className="mt-1 text-xl font-bold">Your schedule</h2></div><Link href="/calendar" className="text-sm font-semibold text-emerald-800 underline">View calendar</Link></div>{upcoming.length ? <ul className="mt-4 divide-y divide-slate-100">{upcoming.map((item) => <li key={item.id} className="py-3"><p className="font-semibold">{item.title}</p><p className="mt-1 text-sm text-slate-500">{item.type === "TASK" ? "Task deadline" : item.type === "OPPORTUNITY" ? "Opportunity" : "Event"} · {formatWhen(item.startsAt)}</p></li>)}</ul> : <p className="mt-4 rounded-xl bg-[#f7f7f3] p-4 text-sm text-slate-600">Nothing scheduled yet. Your events and deadlines will appear here.</p>}</section></div>
    </>}
    {user.role === "ADMIN" ? <Link href="/admin" className="mt-5 inline-block text-sm font-semibold text-emerald-800 underline">Administration</Link> : null}
  </section>;
}