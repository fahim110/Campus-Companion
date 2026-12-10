"use client";

import { useEffect, useState } from "react";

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
const buttonClass = "rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50";

export default function Home() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const [courses, setCourses] = useState([]);
  const [resources, setResources] = useState([]);
  const [resourceTotal, setResourceTotal] = useState(0);
  const [isLoadingResources, setIsLoadingResources] = useState(false);
  const [keyword, setKeyword] = useState("");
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
    async function checkSession() {
      try {
        const result = await apiRequest("/api/auth/me", { cache: "no-store" });
        setUser(result.user);
        const [filterResult, resourceResult, savedBookResult] = await Promise.all([
          apiRequest("/api/resources/filters"),
          apiRequest("/api/resources"),
          apiRequest("/api/books/saved"),
        ]);
        setCourses(filterResult.courses);
        const sharedResources = sharedResourcesOnly(resourceResult.resources);
        setResources(sharedResources);
        setResourceTotal(Math.max(0, resourceResult.total - (resourceResult.resources.length - sharedResources.length)));
        setSavedBooks(savedBookResult.books);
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
  }, []);

  async function loadResources(filters = {}) {
    setIsLoadingResources(true);
    try {
      const params = new URLSearchParams();
      if (filters.keyword ?? keyword) params.set("q", filters.keyword ?? keyword);
      if (filters.courseCode ?? courseCode) params.set("courseCode", filters.courseCode ?? courseCode);
      if (filters.type ?? resourceType) params.set("type", filters.type ?? resourceType);
      params.set("sort", filters.sort ?? sort);
      const result = await apiRequest(`/api/resources?${params.toString()}`, { cache: "no-store" });
      const sharedResources = sharedResourcesOnly(result.resources);
      setResources(sharedResources);
      setResourceTotal(Math.max(0, result.total - (result.resources.length - sharedResources.length)));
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
      setUser(result.user);
      setNotice(authMode === "login" ? "Signed in." : "Student account created and signed in.");
      setNoticeIsError(false);
      await Promise.all([
        loadFilterValues(),
        loadResources({ keyword: "", courseCode: "", type: "" }),
        loadSavedBooks(),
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
      await apiRequest("/api/resources", { method: "POST", body: form });
      formElement.reset();
      setNotice("Resource uploaded.");
      setNoticeIsError(false);
      await loadResources();
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function handleSearch(event) {
    event.preventDefault();
    setNotice("");
    setNoticeIsError(false);
    await loadResources();
  }

  async function handleBookSearch(event) {
    event.preventDefault();
    if (!bookQuery.trim()) return;

    setIsSearchingBooks(true);
    setBookMessage("");
    try {
      const params = new URLSearchParams({ q: bookQuery.trim(), limit: "8" });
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
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Campus Companion</p>
            <h1 className="mt-1 text-2xl font-bold">Academic resources</h1>
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-600">{user.name} · {user.role}</span>
              <button className={buttonClass} onClick={handleLogout}>Sign out</button>
            </div>
          ) : null}
        </header>

        {notice ? (
          <div className={`mb-5 rounded-lg px-4 py-3 text-sm ${noticeIsError ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>
            {notice}
          </div>
        ) : null}

        {checkingSession ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">Checking your sign-in…</section>
        ) : !user ? (
          <section className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">{authMode === "login" ? "Sign in to try the resource APIs" : "Create a student account"}</h2>
            <p className="mt-2 text-sm text-slate-600">A local account lets the page use the protected resource endpoints.</p>

            <form className="mt-5 space-y-3" onSubmit={handleAuth}>
              {authMode === "register" ? (
                <>
                  <label className="block text-sm font-medium">Name<input className={`${inputClass} mt-1`} name="name" required maxLength={100} /></label>
                  <label className="block text-sm font-medium">Student ID (optional)<input className={`${inputClass} mt-1`} name="studentId" /></label>
                  <label className="block text-sm font-medium">Department (optional)<input className={`${inputClass} mt-1`} name="department" /></label>
                </>
              ) : null}
              <label className="block text-sm font-medium">Email<input className={`${inputClass} mt-1`} name="email" type="email" required /></label>
              <label className="block text-sm font-medium">Password<input className={`${inputClass} mt-1`} name="password" type="password" required minLength={8} /></label>
              <button className={buttonClass} disabled={authBusy} type="submit">
                {authBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}
              </button>
            </form>

            <button
              className="mt-4 text-sm text-blue-700 underline"
              onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
            >
              {authMode === "login" ? "Need a local student account? Register" : "Already have an account? Sign in"}
            </button>
            <p className="mt-4 text-xs text-slate-500">For seeded demo accounts, see the credentials in README.md.</p>
          </section>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold">Upload a study resource</h2>
                <p className="mt-1 text-sm text-slate-600">PDF, Office, text, and image files up to 10 MB.</p>
                <form className="mt-4 space-y-3" onSubmit={handleUpload}>
                  <label className="block text-sm font-medium">Title<input className={`${inputClass} mt-1`} name="title" required maxLength={200} /></label>
                  <label className="block text-sm font-medium">Description<textarea className={`${inputClass} mt-1`} name="description" rows={2} maxLength={5000} /></label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm font-medium">Course
                      <select className={`${inputClass} mt-1`} name="courseCode" defaultValue="">
                        <option value="">No course</option>
                        {courses.map((course) => <option key={course.id} value={course.code}>{course.code} · {course.name}</option>)}
                      </select>
                    </label>
                    <label className="block text-sm font-medium">Resource type
                      <select className={`${inputClass} mt-1`} name="type" defaultValue="LECTURE_NOTE">
                        {RESOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="block text-sm font-medium">File<input className={`${inputClass} mt-1`} name="file" type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg" /></label>
                  <button className={buttonClass} type="submit">Upload resource</button>
                </form>
              </section>

              <section className="rounded-2xl bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold">Find book references</h2>
                <p className="mt-1 text-sm text-slate-600">Search book titles and authors through Open Library.</p>
                <form className="mt-4 flex gap-2" onSubmit={handleBookSearch}>
                  <input className={inputClass} value={bookQuery} onChange={(event) => setBookQuery(event.target.value)} placeholder="e.g. operating systems" />
                  <button className={buttonClass} disabled={isSearchingBooks} type="submit">{isSearchingBooks ? "Searching…" : "Search"}</button>
                </form>
                {bookMessage ? <p className="mt-3 text-sm text-slate-600">{bookMessage}</p> : null}
                {books.length ? (
                  <ul className="mt-4 divide-y divide-slate-200">
                    {books.map((book) => (
                      <li className="flex gap-3 py-3" key={book.key || `${book.title}-${book.firstPublishYear}`}>
                        {book.coverUrl ? <img className="h-20 w-14 rounded object-cover" src={book.coverUrl} alt="" /> : <div className="h-20 w-14 rounded bg-slate-100" />}
                        <div>
                          <p className="font-medium">{book.title}</p>
                          <p className="text-sm text-slate-600">{book.authors.join(", ") || "Author not listed"}</p>
                          {book.firstPublishYear ? <p className="text-xs text-slate-500">First published {book.firstPublishYear}</p> : null}
                          <button
                            className="mt-2 text-sm font-semibold text-blue-700 underline disabled:text-slate-400"
                            disabled={!book.key || savingBookKey === book.key || savedBooks.some((savedBook) => savedBook.key === book.key)}
                            onClick={() => handleSaveBook(book)}
                            type="button"
                          >
                            {savingBookKey === book.key ? "Saving…" : savedBooks.some((savedBook) => savedBook.key === book.key) ? "Saved" : "Save book"}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            </div>

            <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">My saved books</h2>
                  <p className="mt-1 text-sm text-slate-600">{savedBooks.length} saved book{savedBooks.length === 1 ? "" : "s"}</p>
                </div>
              </div>
              {savedBooks.length === 0 ? (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No saved books yet. Search above and choose Save book.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200">
                  {savedBooks.map((book) => (
                    <li className="flex flex-wrap items-start justify-between gap-3 py-3" key={book.id}>
                      <div>
                        <p className="font-medium">{book.title}</p>
                        {book.details ? <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{book.details}</p> : null}
                        <a className="mt-1 inline-block text-sm text-blue-700 underline" href={book.bookUrl} target="_blank" rel="noreferrer">Open in Open Library</a>
                      </div>
                      <button
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                        disabled={deletingBookId === book.id}
                        onClick={() => handleDeleteSavedBook(book)}
                        type="button"
                      >
                        {deletingBookId === book.id ? "Removing…" : "Remove"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Resource repository</h2>
                  <p className="mt-1 text-sm text-slate-600">{resourceTotal} matching resource{resourceTotal === 1 ? "" : "s"}</p>
                </div>
                <form className="grid w-full gap-2 sm:grid-cols-2 lg:w-auto lg:grid-cols-4" onSubmit={handleSearch}>
                  <input className={inputClass} value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Search title, course, uploader" />
                  <select className={inputClass} value={courseCode} onChange={(event) => setCourseCode(event.target.value)}>
                    <option value="">All courses</option>
                    {courses.map((course) => <option key={course.id} value={course.code}>{course.code}</option>)}
                  </select>
                  <select className={inputClass} value={resourceType} onChange={(event) => setResourceType(event.target.value)}>
                    <option value="">All types</option>
                    {RESOURCE_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <div className="flex gap-2">
                    <select className={inputClass} value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort resources">
                      <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="title">Title</option>
                    </select>
                    <button className={buttonClass} type="submit">Filter</button>
                  </div>
                </form>
              </div>

              {isLoadingResources ? <p className="mt-5 text-sm text-slate-600">Loading resources…</p> : null}
              {!isLoadingResources && resources.length === 0 ? <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">No resources found yet. Upload one above or change the filters.</p> : null}
              <div className="mt-4 space-y-3">
                {resources.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} user={user} onChanged={loadResources} onMessage={(text, isError = false) => { setNotice(text); setNoticeIsError(isError); }} />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function ResourceCard({ resource, user, onChanged, onMessage }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const canManage = user.id === resource.uploader.id || user.role === "ADMIN";
  const isSavedLibraryBook = resource.type === "BOOK_REFERENCE" && resource.fileUrl.startsWith("https://openlibrary.org/");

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
    <article className="rounded-xl border border-slate-200 p-4">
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
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">{resource.title}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {resource.type.replaceAll("_", " ")} · {resource.course?.code || "No course"} · uploaded by {resource.uploader.name}
              </p>
            </div>
            <a
              className="text-sm font-semibold text-blue-700 underline"
              href={resource.fileUrl}
              target={isSavedLibraryBook ? "_blank" : undefined}
              rel={isSavedLibraryBook ? "noreferrer" : undefined}
            >
              {isSavedLibraryBook ? "Open book reference" : `Download ${resource.fileName}`}
            </a>
          </div>
          {resource.description ? <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{resource.description}</p> : null}
          {canManage && !isSavedLibraryBook ? <div className="mt-3 flex gap-3 text-sm"><button className="text-blue-700 underline" onClick={() => setEditing(true)}>Edit details</button><button className="text-red-700 underline" onClick={deleteResource}>Delete</button></div> : null}
        </>
      )}
    </article>
  );
}
