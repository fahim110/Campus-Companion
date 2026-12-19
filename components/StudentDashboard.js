import Link from "next/link";
import LineIcon from "@/components/LineIcon";

const linkIcons = {
  "Browse resources": "search",
  "Upload a resource": "upload",
  "Uploads": "folder",
  "Saved resources": "bookmark",
  "Saved books": "book",
  "Discover opportunities": "compass",
  "Saved opportunities": "bookmark",
  "Find a tutor": "users",
  "Requests": "clipboard",
  "Tutor profile": "user",
  "Open discussions": "chat",
  "Tasks": "clipboard",
  "Calendar": "calendar",
  "Portfolio": "portfolio",
};

const areas = [
  {
    title: "Academic resources",
    description: "Browse study materials, share files and manage your saved items.",
    links: [
      ["Browse resources", "/?tab=browse"],
      ["Upload a resource", "/?tab=upload"],
      ["Uploads", "/?tab=my-resources&view=uploads"],
      ["Saved resources", "/?tab=my-resources&view=bookmarks"],
      ["Saved books", "/?tab=my-resources&view=saved"],
    ],
  },
  {
    title: "Tutoring",
    description: "Find tutors, manage requests and maintain your tutor profile.",
    links: [
      ["Find a tutor", "/tutoring"],
      ["Requests", "/tutoring/requests"],
      ["Tutor profile", "/tutoring/profile"],
      ["Open discussions", "/discussions"],
    ],
  },
  {
    title: "Planning and portfolio",
    description: "Manage tasks, check your calendar and track achievements.",
    links: [["Tasks", "/tasks"], ["Calendar", "/calendar"], ["Portfolio", "/portfolio"]],
  },
  {
    title: "Opportunities",
    description: "Explore campus opportunities and return to the ones you saved.",
    links: [
      ["Discover opportunities", "/?tab=opportunities"],
      ["Saved opportunities", "/?tab=saved-opportunities"],
    ],
  },
];

export default function StudentDashboard({ user }) {
  return (
    <section className="mx-auto w-full max-w-5xl py-2 sm:py-5" aria-labelledby="dashboard-heading">
      <h1 id="dashboard-heading" className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Dashboard</h1>
      <p className="mt-2 text-slate-600">Welcome, {user.name}. Choose an area to continue.</p>

      <div className="mt-7 grid gap-4 md:grid-cols-2">
        {areas.map((area) => (
          <section key={area.title} className="rounded-2xl border border-[#e1e5dc] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-xl font-bold text-slate-900">{area.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{area.description}</p>
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {area.links.map(([label, href]) => (
                <Link key={href} href={href} prefetch={false} className="flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-emerald-700">
                  <LineIcon name={linkIcons[label]} className="h-5 w-5 shrink-0" />{label}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      {user.role === "ADMIN" ? <Link href="/admin" className="mt-5 inline-block text-sm font-semibold text-emerald-800 underline">Administration</Link> : null}
    </section>
  );
}
