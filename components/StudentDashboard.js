"use client";

import { useEffect, useState } from "react";
import LineIcon from "@/components/LineIcon";

const initialStats = {
  verifiedOrganizers: 0,
  publishedOpportunities: 0,
  registrationClicks: 0,
  sharedResources: 0,
  activeTutors: 0,
  completedTutoringRequests: 0,
  discussionAnswers: 0,
};

const sections = [
  {
    title: "Campus opportunities",
    heading: "Organizers are bringing opportunities to students",
    description: "Verified organizers publish events, contests and scholarships.",
    icon: "compass",
    items: [
      ["Verified organizers", "verifiedOrganizers"],
      ["Published opportunities", "publishedOpportunities"],
      ["Registration link clicks", "registrationClicks"],
    ],
  },
  {
    title: "Shared study resources",
    heading: "Students are sharing materials",
    description: "Study notes, slides and other resources available to the campus.",
    icon: "book",
    items: [["Shared resources", "sharedResources"]],
  },
  {
    title: "Peer tutoring",
    heading: "Students are helping each other learn",
    description: "Tutor profiles and completed tutoring requests.",
    icon: "users",
    items: [
      ["Active tutor profiles", "activeTutors"],
      ["Completed tutoring requests", "completedTutoringRequests"],
    ],
  },
  {
    title: "Course discussions",
    heading: "Knowledge shared through discussions",
    description: "Replies posted to course questions.",
    icon: "chat",
    items: [["Discussion answers", "discussionAnswers"]],
  },
];

function ChartCard({ section, stats }) {
  const values = section.items.map(([, key]) => stats[key]);
  const max = Math.max(...values, 1);

  return (
    <section className="rounded-2xl border border-[#e1e5dc] bg-white p-5 shadow-sm sm:p-6" aria-label={section.title}>
      <div className="flex items-center gap-2 text-emerald-800"><LineIcon name={section.icon} /><p className="text-sm font-semibold">{section.title}</p></div>
      <h2 className="mt-2 text-lg font-bold text-slate-900">{section.heading}</h2>
      <p className="mt-1 min-h-10 text-sm text-slate-600">{section.description}</p>
      <div className="mt-5 space-y-4" role="img" aria-label={section.items.map(([label, key]) => `${label}: ${stats[key]}`).join(". ")}>
        {section.items.map(([label, key], index) => {
          const value = stats[key];
          const width = value === 0 ? 0 : Math.max((value / max) * 100, 4);
          return (
            <div key={key}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="text-slate-600">{label}</span><span className="font-bold text-slate-900">{new Intl.NumberFormat().format(value)}</span></div>
              <div className="h-3 overflow-hidden rounded-full bg-[#edf0e9]"><div className={`h-full rounded-full ${index === 0 ? "bg-emerald-700" : index === 1 ? "bg-[#78947d]" : "bg-[#a8bba5]"}`} style={{ width: `${width}%` }} /></div>
            </div>
          );
        })}
      </div>
      {section.title === "Campus opportunities" ? <p className="mt-5 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">Registration link clicks count visits. They don’t confirm applications or participation.</p> : null}
    </section>
  );
}

export default function StudentDashboard({ user }) {
  const [stats, setStats] = useState(initialStats);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/impact", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load platform activity.");
        if (active) {
          setStats(data.stats);
          setState("ready");
        }
      })
      .catch(() => { if (active) setState("error"); });
    return () => { active = false; };
  }, []);

  return (
    <section className="mx-auto w-full max-w-6xl py-2 sm:py-5" aria-labelledby="dashboard-heading">
      <div className="mb-6">
        <h1 id="dashboard-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h1>
        <p className="mt-2 text-slate-600">Welcome, {user.name}. See how the campus community is learning and taking part.</p>
      </div>
      {state === "loading" ? <div className="rounded-2xl border border-[#e1e5dc] bg-white p-6 text-sm text-slate-500">Loading community activity…</div> :
        state === "error" ? <div role="alert" className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-700">Community activity is unavailable right now.</div> :
          <div className="grid gap-5 sm:grid-cols-2">{sections.map((section) => <ChartCard key={section.title} section={section} stats={stats} />)}</div>}
      {user.role === "ADMIN" ? <a href="/admin" className="mt-5 inline-block text-sm font-semibold text-emerald-800 underline">Administration</a> : null}
    </section>
  );
}
