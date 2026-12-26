"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import PdfViewer from "@/components/pdf-viewer";
import PptxViewer from "@/components/pptx-viewer";
import PeerNavbar from "@/components/PeerNavbar";
import StudentDashboard from "@/components/StudentDashboard";
import OpportunityDiscovery from "@/components/OpportunityDiscovery";
import SavedOpportunities from "@/components/SavedOpportunities";
import ResourceRecommendations from "@/components/ResourceRecommendations";
import { uploadPresigned as uploadToBlob } from "@vercel/blob/client";
import { ALLOWED_FILE_EXTENSIONS, MAX_FILE_SIZE } from "@/lib/resource-constants";

const RESOURCES_PER_PAGE = 12;

const RESOURCE_TYPES = [
  ["LECTURE_NOTE", "Lecture notes"],
  ["SLIDES", "Slides"],
  ["PAST_PAPER", "Past papers"],
  ["LAB_REPORT", "Lab reports"],
  ["STUDY_GUIDE", "Study guides"],
  ["BOOK_REFERENCE", "Book references"],
  ["OTHER", "Other"],
];

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { ...options, credentials: "same-origin" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || "The request could not be completed.");
  return body;
}

// Defense in depth: personal Open Library saves must never show in the shared list.
function isPersonalBookSave(resource) {
  if (resource.type !== "BOOK_REFERENCE") return false;
  try {
    return new URL(resource.fileUrl).hostname.toLowerCase() === "openlibrary.org";
  } catch {
    return false;
  }
}

function sharedResourcesOnly(items = []) {
  return items.filter((resource) => !isPersonalBookSave(resource));
}

const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const buttonClass = "rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50";

export default function Home() {
  return <Suspense fallback={<main className="min-h-screen bg-[#f4f2eb]" />}><HomeContent /></Suspense>;
}

function HomeContent() {

  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = ["browse", "upload", "my-resources", "opportunities", "saved-opportunities"].includes(requestedTab) ? requestedTab : "dashboard";
  const requestedView = searchParams.get("view");
  const myResourcesView = ["uploads", "bookmarks", "saved"].includes(requestedView) ? requestedView : "uploads";

  function navigateToTab(tab, view) {
    const params = new URLSearchParams({ tab });
    if (view) params.set("view", view);
    router.push(`/?${params.toString()}`);
  }
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authMode, setAuthMode] = useState("landing");
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const [courses, setCourses] = useState([]);
  const [resources, setResources] = useState([]);
  const [myResources, setMyResources] = useState([]);
  const [bookmarkedResources, setBookmarkedResources] = useState([]);
  const [resourceTotal, setResourceTotal] = useState(0);
  const [resourcePage, setResourcePage] = useState(1);
  const [resourceQuery, setResourceQuery] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({ keyword: "", courseCode: "", type: "", sort: "newest" });
  const [fileWarning, setFileWarning] = useState("");
  const [isLoadingResources, setIsLoadingResources] = useState(false);
  const [courseCode, setCourseCode] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [sort, setSort] = useState("newest");

  const [bookQuery, setBookQuery] = useState("");
  const [books, setBooks] = useState([]);
  const [savedBooks, setSavedBooks] = useState([]);
  const [bookMessage, setBookMessage] = useState("");
  const [isSearchingBooks, setIsSearchingBooks] = useState(false);
  const [savingBookKey, setSavingBookKey] = useState("");
  const [deletingBookId, setDeletingBookId] = useState(null);

  useEffect(() => {
    if (!notice || noticeIsError) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, noticeIsError]);

  useEffect(() => {
    async function checkSession() {
      try {
        const result = await apiRequest("/api/auth/me", { cache: "no-store" });

if (result.user?.role === "ORGANIZER") {
  router.replace("/organizer");
  return;
}

if (result.user?.role === "ADMIN") {
  router.replace("/admin");
  return;
}

        setUser(result.user);
        const [filterResult, resourceResult, savedBookResult, bookmarkResult, ownResourceResult] = await Promise.all([
          apiRequest("/api/resources/filters"),
          apiRequest(`/api/resources?limit=${RESOURCES_PER_PAGE}&page=1`),
          apiRequest("/api/books/saved"),
          apiRequest("/api/resources/bookmarks"),
          apiRequest("/api/resources?mine=true&limit=50", { cache: "no-store" }),
        ]);
        setCourses(filterResult.courses);
        const sharedResources = sharedResourcesOnly(resourceResult.resources);
        setResources(sharedResources);
        setResourceTotal(Math.max(0, resourceResult.total - (resourceResult.resources.length - sharedResources.length)));
        setResourcePage(resourceResult.page);
        setSavedBooks(savedBookResult.books);
        setBookmarkedResources(bookmarkResult.resources);
        setMyResources(sharedResourcesOnly(ownResourceResult.resources));
      } catch (error) {
        // A 401 is the normal signed-out state; other errors usually mean the local API or DB is not ready.
        if (!String(error.message).includes("Not authenticated")) {
          setNotice(error.message);
          setNoticeIsError(true);
        }
      } finally {
        setCheckingSession(false);
      }
    }

    checkSession();
  }, [router]);

  async function loadResources(filters = {}) {
    setIsLoadingResources(true);
    try {
      const selected = { ...appliedFilters, ...filters };
      const params = new URLSearchParams();
      if (selected.keyword) params.set("q", selected.keyword);
      if (selected.courseCode) params.set("courseCode", selected.courseCode);
      if (selected.type) params.set("type", selected.type);
      params.set("sort", selected.sort);
      params.set("page", String(filters.page ?? resourcePage));
      params.set("limit", String(RESOURCES_PER_PAGE));
      const result = await apiRequest(`/api/resources?${params.toString()}`, { cache: "no-store" });
      const lastPage = Math.max(1, Math.ceil(result.total / RESOURCES_PER_PAGE));
      if (result.page > lastPage) {
        await loadResources({ ...selected, page: lastPage });
        return;
      }
      const sharedResources = sharedResourcesOnly(result.resources);
      setResources(sharedResources);
      setResourceTotal(Math.max(0, result.total - (result.resources.length - sharedResources.length)));
      setResourcePage(result.page);
      setAppliedFilters({ keyword: selected.keyword, courseCode: selected.courseCode, type: selected.type, sort: selected.sort });
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    } finally {
      setIsLoadingResources(false);
    }
  }

  async function loadFilterValues() {
    try {
      const result = await apiRequest("/api/resources/filters");
      setCourses(result.courses);
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function loadMyResources() {
    try {
      const result = await apiRequest("/api/resources?mine=true&limit=50", { cache: "no-store" });
      setMyResources(sharedResourcesOnly(result.resources));
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function loadBookmarkedResources() {
    try {
      const result = await apiRequest("/api/resources/bookmarks", { cache: "no-store" });
      setBookmarkedResources(result.resources);
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function handleRemoveBookmark(resource) {
    try {
      await apiRequest(`/api/resources/${resource.id}/bookmark`, { method: "DELETE" });
      setBookmarkedResources((current) => current.filter((savedResource) => savedResource.id !== resource.id));
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function loadSavedBooks() {
    const result = await apiRequest("/api/books/saved", { cache: "no-store" });
    setSavedBooks(result.books);
  }

  async function handleAuth(event) {
    event.preventDefault();
    setAuthBusy(true);
    setNotice("");

    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());

    try {
      const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const result = await apiRequest(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
if (result.user?.role === "ORGANIZER") {
  router.replace("/organizer");
  return;
}

if (result.user?.role === "ADMIN") {
  router.replace("/admin");
  return;
}

      setUser(result.user);
      setNotice(authMode === "login" ? "Signed in." : "Student account created and signed in.");
      setNoticeIsError(false);
      await Promise.all([
        loadFilterValues(),
        loadResources({ keyword: "", courseCode: "", type: "", sort: "newest", page: 1 }),
        loadSavedBooks(),
        loadMyResources(),
        loadBookmarkedResources(),
      ]);
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      setUser(null);
      setResources([]);
      setResourceTotal(0);
      setSavedBooks([]);
      setMyResources([]);
      setBookmarkedResources([]);
      setBooks([]);
      setNotice("You are signed out.");
      setNoticeIsError(false);
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function handleUpload(event) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    try {
      const file = form.get("file");
      if (process.env.NODE_ENV === "development") {
        await apiRequest("/api/resources", { method: "POST", body: form });
      } else {
        if (!(file instanceof File) || !user?.id) throw new Error("Choose a file to upload.");
        const blob = await uploadToBlob(`resources/${user.id}/${file.name}`, file, {
          access: "private",
          handleUploadUrl: "/api/uploads",
          clientPayload: JSON.stringify({ purpose: "resource", userId: user.id }),
        });
        await apiRequest("/api/resources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            blobUrl: blob.url,
            fileName: file.name,
            title: form.get("title"),
            courseCode: form.get("courseCode"),
            type: form.get("type"),
            description: form.get("description"),
          }),
        });
      }
      formElement.reset();
      setNotice("Resource uploaded.");
      setNoticeIsError(false);
      await Promise.all([loadResources(), loadMyResources(), loadFilterValues()]);
      navigateToTab("my-resources", "uploads");
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function handleSearch(event) {
    event.preventDefault();
    setNotice("");
    setNoticeIsError(false);
    await loadResources({ keyword: resourceQuery.trim(), courseCode, type: resourceType, sort, page: 1 });
  }

  function checkUploadFile(event) {
    const file = event.currentTarget.files?.[0];
    if (!file) { setFileWarning(""); return; }
    const extension = file.name.includes(".") ? `.${file.name.split(".").pop().toLowerCase()}` : "";
    const warning = !ALLOWED_FILE_EXTENSIONS.has(extension)
      ? "File type not supported. Choose a PDF, Word, PowerPoint, text, or image file."
      : file.size > MAX_FILE_SIZE ? "Files must be 10 MB or smaller." : "";
    setFileWarning(warning);
    if (warning) event.currentTarget.value = "";
  }

  async function handleBookSearch(event) {
    event.preventDefault();
    await searchBooks(bookQuery);
  }

  async function searchBooks(query) {
    if (!query.trim()) {
      setBooks([]);
      setBookMessage("");
      return;
    }
    setIsSearchingBooks(true);
    setBookMessage("");
    try {
      const params = new URLSearchParams({ q: query.trim(), limit: "8" });
      const result = await apiRequest(`/api/books/search?${params.toString()}`);
      setBooks(result.books);
      if (result.books.length === 0) setBookMessage("No books found. Try a different search.");
    } catch (error) {
      setBookMessage(error.message);
      setBooks([]);
    } finally {
      setIsSearchingBooks(false);
    }
  }

  async function handleSaveBook(book) {
    if (!book.key) return;
    setSavingBookKey(book.key);
    try {
      const result = await apiRequest("/api/books/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(book),
      });
      setSavedBooks((current) => [result.book, ...current]);
      setNotice("Book saved to your library.");
      setNoticeIsError(false);
      await loadResources();
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    } finally {
      setSavingBookKey("");
    }
  }

  async function handleDeleteSavedBook(book) {
    setDeletingBookId(book.id);
    try {
      await apiRequest(`/api/books/saved/${book.id}`, { method: "DELETE" });
      setSavedBooks((current) => current.filter((savedBook) => savedBook.id !== book.id));
      setNotice("Book removed from your library.");
      setNoticeIsError(false);
      await loadResources();
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    } finally {
      setDeletingBookId(null);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f2eb] text-slate-900">
      {checkingSession || user ? <PeerNavbar user={user} onLogout={handleLogout} /> : null}

      <div className="mx-auto w-full px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        {notice ? <div className={`mb-5 rounded-lg px-4 py-3 text-sm ${noticeIsError ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>{notice}</div> : null}

        {checkingSession ? <section className="rounded-2xl bg-white p-6 shadow-sm">Checking your sign-in…</section> : !user && authMode === "landing" ? (
          <>
            <header className="mb-8 flex items-center justify-between rounded-2xl bg-white px-5 py-4 shadow-sm">
              <Link href="/" className="text-xl font-extrabold text-emerald-900">Campus Companion</Link>
              <button type="button" onClick={() => setAuthMode("login")} className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50">Log in</button>
            </header>
            <section className="grid items-center gap-8 rounded-3xl bg-white p-7 shadow-sm sm:p-10 lg:grid-cols-2 lg:p-14">
              <div><p className="text-sm font-bold uppercase tracking-widest text-emerald-800">Your campus community</p><h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl">Learn. Connect.<br /><span className="text-emerald-800">Achieve more.</span></h1><p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">Share knowledge, find academic support, and discover opportunities with your campus community.</p><button type="button" onClick={() => setAuthMode("register")} className={`${buttonClass} mt-7 px-5 py-3`}>Join the community →</button></div>
              <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-50 via-[#f4f2eb] to-emerald-100 p-6 text-center"><img src="/campus-learning-illustration.png" alt="Campus learning with books, a graduation cap, and a laptop" className="h-52 w-full object-contain" /><p className="mt-2 text-xl font-bold text-emerald-950">A better campus, built together.</p></div>
            </section>
            <section className="mx-auto mt-14 max-w-6xl" aria-labelledby="how-it-works"><p className="text-sm font-bold uppercase tracking-widest text-emerald-800">Made for campus life</p><h2 id="how-it-works" className="mt-2 text-2xl font-bold">Everything you need to learn and take part</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">Campus Companion brings academic support and campus activities into one place, so you can spend less time searching and more time moving forward.</p><div className="mt-10 space-y-12">{[["Academic resources", "Find the material you need for your courses. Browse notes, slides, past papers, and study guides shared by students. Preview files before downloading, bookmark useful resources to revisit later, and leave a rating to help classmates discover helpful materials.", "Search by course · Preview before download · Save and review"], ["Tutoring and discussions", "Learning is easier with support. Search for peer tutors by course or subject, send and manage tutoring requests, and ask questions in open discussions where other students can respond.", "Find tutors · Manage requests · Ask and answer questions"], ["Tasks and calendar", "Keep your semester organized in one personal space. Add deadlines and events, check what is coming up, and track tasks from pending to complete so important work stays visible.", "Track deadlines · Review your schedule · See your progress"], ["Opportunities", "Explore campus contests, scholarships, and events. Read the details, keep opportunities you are interested in, and use their dates to plan your next step.", "Explore listings · Save opportunities · Keep dates in view"]].map(([title, description, tags], index) => <article key={title} className="grid items-center gap-6 md:min-h-64 md:grid-cols-2 md:gap-12"><div className={`flex justify-center ${index % 2 ? "md:order-2" : ""}`}><div className="h-56 w-full max-w-sm rounded-3xl bg-white/50 bg-[url(/education-feature-icons.png)] bg-no-repeat" style={{ backgroundSize: "200% 200%", backgroundPosition: ["left top", "right top", "left bottom", "right bottom"][index] }} role="img" aria-label={`${title} illustration`} /></div><div className="py-5"><h3 className="text-2xl font-bold">{title}</h3><p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">{description}</p><p className="mt-5 text-xs font-semibold leading-6 text-emerald-900">{tags}</p></div></article>)}</div></section>
          </>
        ) : !user ? (
          <section className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow-sm">
            <h1 className="text-xl font-semibold">{authMode === "login" ? "Sign in to Campus Companion" : "Create a student account"}</h1>
            <p className="mt-2 text-sm text-slate-600">Sign in to browse, upload, and manage academic resources.</p>
            <form className="mt-5 space-y-3" onSubmit={handleAuth}>
              {authMode === "register" ? <><label className="block text-sm font-medium">Name<input className={`${inputClass} mt-1`} name="name" required maxLength={100} /></label><label className="block text-sm font-medium">Student ID (optional)<input className={`${inputClass} mt-1`} name="studentId" /></label><label className="block text-sm font-medium">Department (optional)<input className={`${inputClass} mt-1`} name="department" /></label></> : null}
              <label className="block text-sm font-medium">Email<input className={`${inputClass} mt-1`} name="email" type="email" required /></label>
              <label className="block text-sm font-medium">Password<input className={`${inputClass} mt-1`} name="password" type="password" required minLength={8} /></label>
              <button className={buttonClass} disabled={authBusy} type="submit">{authBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
            </form>
            <button className="mt-4 text-sm text-emerald-800 underline" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "Need an STUDENT account? Register" : "Already have an account? Sign in"}</button>
            <button className="mt-4 block text-sm text-slate-600 underline" onClick={() => setAuthMode("landing")}>Back to home</button>
{authMode === "login" && (
  <p className="mt-4 text-sm text-slate-600">
    <Link
      href="/organizer/register"
      className="text-emerald-800 underline"
    >
      Need an ORGANIZER account? Register
    </Link>
  </p>
)}
          </section>
        ) : activeTab === "dashboard" ? (
          <StudentDashboard user={user} />
        ) : activeTab === "browse" ? (
          <>
            <section className="relative z-[5] mb-6 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
              <div><p className="text-sm font-semibold text-emerald-800">Open Library</p><h2 className="text-xl font-bold">Find a book reference</h2><p className="mt-1 text-sm text-slate-600">Saved books are private to your account and do not appear in the shared repository.</p></div>
              <form className="relative mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={handleBookSearch}>
                <input className={inputClass} value={bookQuery} onChange={(event) => setBookQuery(event.target.value)} placeholder="Search by book title or author" aria-label="Search Open Library" />
                <button className={`${buttonClass} shrink-0`} disabled={isSearchingBooks} type="submit">{isSearchingBooks ? "Searching…" : "Search books"}</button>
                {(books.length > 0 || bookMessage || isSearchingBooks) ? (
                  <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                    {isSearchingBooks ? <p className="p-4 text-sm text-slate-600">Searching Open Library…</p> : null}
                    {!isSearchingBooks && bookMessage ? <p className="p-4 text-sm text-slate-600">{bookMessage}</p> : null}
                    {!isSearchingBooks && books.length ? <ul className="divide-y divide-slate-100">{books.map((book) => <li className="flex items-center justify-between gap-4 p-4" key={book.key || book.title}><div className="min-w-0"><p className="font-semibold">{book.title}</p><p className="text-sm text-slate-600">{book.authors.join(", ") || "Author not listed"}{book.firstPublishYear ? ` · ${book.firstPublishYear}` : ""}</p></div><button className="shrink-0 rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50" disabled={!book.key || savingBookKey === book.key || savedBooks.some((savedBook) => savedBook.key === book.key)} onClick={() => handleSaveBook(book)} type="button">{savingBookKey === book.key ? "Saving…" : savedBooks.some((savedBook) => savedBook.key === book.key) ? "Saved" : "Save book"}</button></li>)}</ul> : null}
                  </div>
                ) : null}
              </form>
            </section>
            <div className="mb-6"><p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">Discover</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Browse resources</h1><p className="mt-2 text-sm text-slate-600">Find study materials shared by students across your campus.</p></div>
            {user.role === "STUDENT" ? <ResourceRecommendations onSelectCourse={(code) => {
              setResourceQuery("");
              setCourseCode(code);
              setResourceType("");
              setSort("newest");
              loadResources({ keyword: "", courseCode: code, type: "", sort: "newest", page: 1 });
              document.getElementById("resource-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }} /> : null}
            <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
              <aside className="rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="font-semibold">Filter resources</h2>
                <form className="mt-4 space-y-4" onSubmit={handleSearch}>
                  <label className="block text-sm font-medium">Search<input className={`${inputClass} mt-1`} value={resourceQuery} onChange={(event) => setResourceQuery(event.target.value)} placeholder="Title, course, or uploader" /></label>
                  <label className="block text-sm font-medium">Course<select className={`${inputClass} mt-1`} value={courseCode} onChange={(event) => setCourseCode(event.target.value)}><option value="">Any course</option>{courses.map((course) => <option key={course.id} value={course.code}>{course.code}</option>)}</select></label>
                  <label className="block text-sm font-medium">Type<select className={`${inputClass} mt-1`} value={resourceType} onChange={(event) => setResourceType(event.target.value)}><option value="">All types</option>{RESOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <label className="block text-sm font-medium">Order<select className={`${inputClass} mt-1`} value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title</option></select></label>
                  <button className={`${buttonClass} w-full`} type="submit">Apply filters</button>
                  <button className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50" type="button" onClick={() => { setResourceQuery(""); setCourseCode(""); setResourceType(""); setSort("newest"); loadResources({ keyword: "", courseCode: "", type: "", sort: "newest", page: 1 }); }}>Clear filters</button>
                </form>
              </aside>
              <section id="resource-results" className="scroll-mt-20">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Quick resource type filters">
                    {[ ["", "All"], ["LECTURE_NOTE", "Lecture notes"], ["SLIDES", "Slides"], ["PAST_PAPER", "Past papers"] ].map(([type, label]) => <button key={label} onClick={() => { setResourceType(type); loadResources({ type, page: 1 }); }} className={`rounded-full px-4 py-2 text-sm font-semibold ${appliedFilters.type === type ? "bg-emerald-800 text-white" : "bg-white text-slate-700 hover:bg-emerald-50"}`}>{label}</button>)}
                  </div>
                  <p className="text-sm text-slate-600">{resourceTotal} resource{resourceTotal === 1 ? "" : "s"}</p>
                </div>
                {isLoadingResources ? <p className="rounded-xl bg-white p-5 text-sm text-slate-600">Loading resources…</p> : null}
                {!isLoadingResources && resources.length === 0 ? <p className="rounded-xl bg-white p-6 text-sm text-slate-600">No resources found. Try different filters or upload the first one.</p> : null}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{resources.map((resource) => <ResourceCard key={resource.id} resource={resource} user={user} onChanged={loadResources} onMessage={(text, isError = false) => { setNotice(text); setNoticeIsError(isError); }} />)}</div>
                {resourceTotal > RESOURCES_PER_PAGE && !isLoadingResources ? (
                  <nav aria-label="Resource pages" className="mt-5 flex items-center justify-end gap-3">
                    <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40" disabled={resourcePage <= 1} onClick={() => loadResources({ page: resourcePage - 1 })}>Previous</button>
                    <span className="text-sm text-slate-600">Page {resourcePage} of {Math.ceil(resourceTotal / RESOURCES_PER_PAGE)}</span>
                    <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40" disabled={resourcePage >= Math.ceil(resourceTotal / RESOURCES_PER_PAGE)} onClick={() => loadResources({ page: resourcePage + 1 })}>Next page</button>
                  </nav>
                ) : null}
              </section>
            </div>
          </>
          ) : activeTab === "opportunities" ? (
  <OpportunityDiscovery />
  ) : activeTab === "saved-opportunities" ? (
  <SavedOpportunities />
        ) : activeTab === "upload" ? (
          <section className="mx-auto w-full max-w-5xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">Contribute</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Upload a resource</h1><p className="mt-2 text-sm text-slate-600">Share notes and learning materials with everyone in your campus community.</p>
            <form className="mt-6 space-y-5" onSubmit={handleUpload} onReset={() => setFileWarning("")}>
              <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-800/30 bg-white p-6 text-center hover:border-emerald-700"><span className="text-lg font-semibold">Choose a file to upload</span><span className="mt-1 text-sm text-slate-500">PDF, Office, text, or image · up to 10 MB</span><input className="mt-4 max-w-full text-sm" name="file" type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg" onChange={checkUploadFile} aria-describedby={fileWarning ? "file-warning" : undefined} />{fileWarning ? <span id="file-warning" role="alert" className="mt-2 text-sm font-medium text-red-700">{fileWarning}</span> : null}</label>
              <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
                <label className="block text-sm font-medium">Title<input className={`${inputClass} mt-1`} name="title" required maxLength={200} placeholder="Give your resource a clear title" /></label>
                <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Course <span className="font-normal text-slate-500">(optional)</span><input className={`${inputClass} mt-1`} name="courseCode" maxLength={100} placeholder="Enter a course code or name" /></label><label className="block text-sm font-medium">Type<select className={`${inputClass} mt-1`} name="type" defaultValue="LECTURE_NOTE">{RESOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
                <label className="mt-4 block text-sm font-medium">Description <span className="font-normal text-slate-500">(optional)</span><textarea className={`${inputClass} mt-1`} name="description" rows={4} maxLength={5000} placeholder="Add details that help other students find and use this resource" /></label>
                <div className="mt-5 flex justify-end gap-2"><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold" type="reset">Clear</button><button className={buttonClass} type="submit">Upload resource</button></div>
              </div>
            </form>
          </section>
        ) : (
          <section>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">Your account</p><h1 className="mt-1 text-3xl font-bold tracking-tight">My Resources</h1><p className="mt-2 text-sm text-slate-600">Manage your uploads and personal book list.</p>
            <div className="mt-5 flex gap-5 border-b border-slate-300">
              {[["uploads", "Uploads"], ["bookmarks", "Saved resources"], ["saved", "Saved books"]].map(([tab, label]) => (
                <button key={tab} onClick={() => { navigateToTab("my-resources", tab); if (tab === "bookmarks") loadBookmarkedResources(); }} className={`border-b-2 px-1 py-3 text-sm font-semibold ${myResourcesView === tab ? "border-emerald-800 text-emerald-800" : "border-transparent text-slate-600"}`}>
                  {label}
                </button>
              ))}
            </div>

            {myResourcesView === "uploads" ? (
              <div className="mt-5 space-y-3">
                {myResources.length === 0 ? <div className="rounded-2xl bg-white p-6 text-sm text-slate-600">You have not uploaded any resources yet.</div> : myResources.map((resource) => <ResourceCard key={resource.id} resource={resource} user={user} showThumbnail={false} showManagement onChanged={() => Promise.all([loadMyResources(), loadResources()])} onMessage={(text, isError = false) => { setNotice(text); setNoticeIsError(isError); }} />)}
              </div>
            ) : myResourcesView === "bookmarks" ? (
              <div className="mt-5 space-y-3">
                {bookmarkedResources.length === 0 ? <div className="rounded-2xl bg-white p-6 text-sm text-slate-600">You have no saved resources yet. Open a resource and choose Save for later.</div> : bookmarkedResources.map((resource) => (
                  <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 shadow-sm" key={resource.id}>
                    <div className="min-w-0 flex-1">
                      <Link className="font-semibold text-emerald-900 hover:underline" href={`/resources/${resource.id}`}>{resource.title}</Link>
                      <p className="mt-1 text-sm text-slate-500">{resource.course?.code || "General"} · {resource.type.replaceAll("_", " ")}</p>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-3">
                      <ResourceThumbnail resource={resource} />
                      <div className="flex flex-col gap-2">
                        <Link className="rounded-lg border border-emerald-800 px-3 py-1.5 text-center text-sm font-semibold text-emerald-800 hover:bg-emerald-50" href={`/resources/${resource.id}`}>View</Link>
                        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50" onClick={() => handleRemoveBookmark(resource)} type="button">Remove</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl bg-white p-5 shadow-sm">
                {savedBooks.length === 0 ? <p className="text-sm text-slate-600">No saved books yet. Search for a book in Browse.</p> : <ul className="divide-y divide-slate-100">{savedBooks.map((book) => <li className="flex flex-wrap items-start justify-between gap-4 py-4" key={book.id}><div><p className="font-semibold">{book.title}</p>{book.details ? <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{book.details}</p> : null}<a className="mt-2 inline-block text-sm font-semibold text-emerald-800 underline" href={book.bookUrl} target="_blank" rel="noreferrer">Open book reference</a></div><button className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50" disabled={deletingBookId === book.id} onClick={() => handleDeleteSavedBook(book)} type="button">{deletingBookId === book.id ? "Removing…" : "Remove"}</button></li>)}</ul>}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function ResourceCard({ resource, user, onChanged, onMessage, showThumbnail = true, showManagement = false }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const canManage = user.id === resource.uploader.id || user.role === "ADMIN";
  const isSavedLibraryBook = resource.type === "BOOK_REFERENCE" && resource.fileUrl.startsWith("https://openlibrary.org/");
  const hasUploadedFile = resource.fileUrl === `/api/resources/${resource.id}/download`;
  const fileExtension = resource.fileName.split(".").pop().toLowerCase();
  const isPdf = fileExtension === "pdf";
  const isPptx = fileExtension === "pptx";
  const isImage = ["png", "jpg", "jpeg"].includes(fileExtension);
  const typeLabel = RESOURCE_TYPES.find(([value]) => value === resource.type)?.[1] || "Resource";
  const uploadedDate = new Date(resource.createdAt).toLocaleDateString();
  const fileSize = resource.fileSize ? `${(resource.fileSize / (1024 * 1024)).toFixed(1)} MB` : "Reference";

  async function saveChanges(event) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());

    try {
      await apiRequest(`/api/resources/${resource.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      setEditing(false);
      onMessage("Resource updated.");
      await onChanged();
    } catch (error) {
      onMessage(error.message, true);
    } finally {
      setSaving(false);
    }
  }

  async function deleteResource() {
    if (!window.confirm(`Delete “${resource.title}”?`)) return;
    try {
      await apiRequest(`/api/resources/${resource.id}`, { method: "DELETE" });
      onMessage("Resource deleted.");
      await onChanged();
    } catch (error) {
      onMessage(error.message, true);
    }
  }

  return (
    <article className="flex min-h-52 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      {editing ? (
        <form className="space-y-3" onSubmit={saveChanges}>
          <label className="block text-sm font-medium">Title<input className={`${inputClass} mt-1`} name="title" defaultValue={resource.title} required maxLength={200} /></label>
          <label className="block text-sm font-medium">Description<textarea className={`${inputClass} mt-1`} name="description" defaultValue={resource.description || ""} maxLength={5000} /></label>
          <label className="block text-sm font-medium">Type
            <select className={`${inputClass} mt-1`} name="type" defaultValue={resource.type}>
              {RESOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Course code (leave empty for no course)<input className={`${inputClass} mt-1`} name="courseCode" defaultValue={resource.course?.code || ""} /></label>
          <div className="flex gap-2"><button className={buttonClass} disabled={saving} type="submit">Save</button><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm" type="button" onClick={() => setEditing(false)}>Cancel</button></div>
        </form>
      ) : (
        <>
          <div className={showThumbnail ? "flex-1" : "flex flex-1 items-start gap-4"}>
            <div className={showThumbnail ? "min-w-0" : "min-w-0 flex-1"}>
            {showThumbnail ? <Link href={`/resources/${resource.id}`} className="relative mb-3 flex h-40 items-end overflow-hidden rounded-xl bg-gradient-to-br from-emerald-50 to-slate-100 p-4" aria-label={`Preview ${resource.title}`}>
              {hasUploadedFile && isPdf ? <div className="pointer-events-none absolute inset-0"><PdfViewer src={`/api/resources/${resource.id}/download?preview=1`} thumbnail /></div> : null}
              {hasUploadedFile && isPptx ? <div className="pointer-events-none absolute inset-0"><PptxViewer src={`/api/resources/${resource.id}/download?preview=1`} thumbnail /></div> : null}
              {hasUploadedFile && isImage ? <Image src={`/api/resources/${resource.id}/download?preview=1`} alt={`Preview of ${resource.title}`} fill unoptimized sizes="(max-width: 640px) 100vw, 320px" className="object-cover" /> : null}
              <span className="relative rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-emerald-900 shadow-sm">{typeLabel}</span>
            </Link> : null}
            <Link href={`/resources/${resource.id}`} className="line-clamp-2 font-semibold leading-snug hover:text-emerald-800">{resource.title}</Link>
            <p className="mt-2 text-xs text-slate-500">{resource.course?.code || "General"} · by {resource.uploader.name}</p>
            {resource.description ? <p className="mt-2 line-clamp-2 text-sm text-slate-600">{resource.description}</p> : null}
            </div>
            {!showThumbnail ? <ResourceThumbnail resource={resource} /> : null}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">{uploadedDate} · {fileSize}</span>
            <div className="flex items-center gap-2">
              <Link href={`/resources/${resource.id}`} className="shrink-0 rounded-lg border border-emerald-800 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">Preview</Link>
              {isSavedLibraryBook ? (
                <a className="shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900" href={resource.fileUrl} target="_blank" rel="noreferrer">Open</a>
              ) : hasUploadedFile ? (
                <a className="shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900" href={`/api/resources/${resource.id}/download`}>Download</a>
              ) : (
                <span className="shrink-0 cursor-not-allowed rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500" title="This demo resource has no attached file. Upload a real file to test downloads.">File unavailable</span>
              )}
            </div>
          </div>
          {showManagement && canManage && !isSavedLibraryBook ? <div className="mt-3 flex gap-4 text-sm"><button className="text-emerald-800 underline" onClick={() => setEditing(true)}>Edit details</button><button className="text-red-700 underline" onClick={deleteResource}>Delete</button></div> : null}
        </>
      )}
    </article>
  );
}

function ResourceThumbnail({ resource }) {
  const hasUploadedFile = resource.fileUrl === `/api/resources/${resource.id}/download`;
  const fileExtension = resource.fileName?.split(".").pop().toLowerCase();
  const isPdf = hasUploadedFile && fileExtension === "pdf";
  const isPptx = hasUploadedFile && fileExtension === "pptx";
  const isImage = hasUploadedFile && ["png", "jpg", "jpeg"].includes(fileExtension);
  const typeLabel = RESOURCE_TYPES.find(([value]) => value === resource.type)?.[1] || "Resource";

  return (
    <Link href={`/resources/${resource.id}`} className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-gradient-to-br from-emerald-50 to-slate-100" aria-label={`Preview ${resource.title}`}>
      {isPdf ? <div className="pointer-events-none absolute inset-0"><PdfViewer src={`/api/resources/${resource.id}/download?preview=1`} thumbnail /></div> : null}
      {isPptx ? <div className="pointer-events-none absolute inset-0"><PptxViewer src={`/api/resources/${resource.id}/download?preview=1`} thumbnail /></div> : null}
      {isImage ? <Image src={`/api/resources/${resource.id}/download?preview=1`} alt={`Preview of ${resource.title}`} fill unoptimized sizes="112px" className="object-cover" /> : null}
      {!isPdf && !isPptx && !isImage ? <span className="absolute inset-0 flex items-center justify-center p-2 text-center text-[10px] font-semibold text-emerald-900">{typeLabel}</span> : null}
    </Link>
  );
}
