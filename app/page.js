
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
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      body.error || body.message || "The request could not be completed."
    );
  }

  return body;
}

// Personal Open Library saves must never appear in the shared resource list.
function isPersonalBookSave(resource) {
  if (resource.type !== "BOOK_REFERENCE") return false;

  try {
    return (
      new URL(resource.fileUrl).hostname.toLowerCase() === "openlibrary.org"
    );
  } catch {
    return false;
  }
}

function sharedResourcesOnly(items = []) {
  return items.filter((resource) => !isPersonalBookSave(resource));
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";

const buttonClass =
  "rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50";

export default function Home() {
  const [activeTab, setActiveTab] = useState("browse");
  const [myResourcesView, setMyResourcesView] = useState("uploads");

  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [authMode, setAuthMode] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);

  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const [courses, setCourses] = useState([]);
  const [resources, setResources] = useState([]);
  const [myResources, setMyResources] = useState([]);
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

  // Check current login session.
  useEffect(() => {
    async function checkSession() {
      try {
        const result = await apiRequest("/api/auth/me", {
          cache: "no-store",
        });

        setUser(result.user);

        const [filterResult, resourceResult, savedBookResult] =
          await Promise.all([
            apiRequest("/api/resources/filters"),
            apiRequest("/api/resources"),
            apiRequest("/api/books/saved"),
          ]);

        setCourses(filterResult.courses);

        const sharedResources = sharedResourcesOnly(
          resourceResult.resources
        );

        setResources(sharedResources);

        setResourceTotal(
          Math.max(
            0,
            resourceResult.total -
              (resourceResult.resources.length - sharedResources.length)
          )
        );

        setSavedBooks(savedBookResult.books);

        const ownResourceResult = await apiRequest(
          "/api/resources?mine=true&limit=50",
          { cache: "no-store" }
        );

        setMyResources(sharedResourcesOnly(ownResourceResult.resources));
      } catch (error) {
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

  // Load shared resources.
  async function loadResources(filters = {}) {
    setIsLoadingResources(true);

    try {
      const params = new URLSearchParams();

      if (filters.keyword ?? keyword) {
        params.set("q", filters.keyword ?? keyword);
      }

      if (filters.courseCode ?? courseCode) {
        params.set("courseCode", filters.courseCode ?? courseCode);
      }

      if (filters.type ?? resourceType) {
        params.set("type", filters.type ?? resourceType);
      }

      params.set("sort", filters.sort ?? sort);

      const result = await apiRequest(
        `/api/resources?${params.toString()}`,
        { cache: "no-store" }
      );

      const sharedResources = sharedResourcesOnly(result.resources);

      setResources(sharedResources);

      setResourceTotal(
        Math.max(
          0,
          result.total -
            (result.resources.length - sharedResources.length)
        )
      );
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
      const result = await apiRequest(
        "/api/resources?mine=true&limit=50",
        { cache: "no-store" }
      );

      setMyResources(sharedResourcesOnly(result.resources));
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    }
  }

  async function loadSavedBooks() {
    const result = await apiRequest("/api/books/saved", {
      cache: "no-store",
    });

    setSavedBooks(result.books);
  }

  // Login and registration.
  async function handleAuth(event) {
    event.preventDefault();

    setAuthBusy(true);
    setNotice("");

    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());

    try {
      const endpoint =
        authMode === "login"
          ? "/api/auth/login"
          : "/api/auth/register";

      const result = await apiRequest(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      setUser(result.user);

      // Notify the shared Navbar about the authentication change.
      window.dispatchEvent(new Event("auth-changed"));

      setNotice(
        authMode === "login"
          ? "Signed in."
          : "Student account created and signed in."
      );

      setNoticeIsError(false);

      await Promise.all([
        loadFilterValues(),
        loadResources({
          keyword: "",
          courseCode: "",
          type: "",
        }),
        loadSavedBooks(),
        loadMyResources(),
      ]);
    } catch (error) {
      setNotice(error.message);
      setNoticeIsError(true);
    } finally {
      setAuthBusy(false);
    }
  }

  // Upload a resource.
  async function handleUpload(event) {
    event.preventDefault();

    setNotice("");

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    try {
      await apiRequest("/api/resources", {
        method: "POST",
        body: form,
      });

      formElement.reset();

      setNotice("Resource uploaded.");
      setNoticeIsError(false);

      await Promise.all([
        loadResources(),
        loadMyResources(),
        loadFilterValues(),
      ]);

      setActiveTab("my-resources");
      setMyResourcesView("uploads");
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

  // Search books from Open Library.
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
      const params = new URLSearchParams({
        q: query.trim(),
        limit: "8",
      });

      const result = await apiRequest(
        `/api/books/search?${params.toString()}`
      );

      setBooks(result.books);

      if (result.books.length === 0) {
        setBookMessage("No books found. Try a different search.");
      }
    } catch (error) {
      setBookMessage(error.message);
      setBooks([]);
    } finally {
      setIsSearchingBooks(false);
    }
  }

  // Global search from the resource search bar.
  async function handleGlobalSearch(event) {
    event.preventDefault();

    const query = keyword.trim();

    setActiveTab("browse");
    setCourseCode("");
    setResourceType("");
    setSort("newest");
    setBookQuery(query);
    setNotice("");

    await Promise.all([
      loadResources({
        keyword: query,
        courseCode: "",
        type: "",
        sort: "newest",
      }),
      searchBooks(query),
    ]);
  }

  async function handleSaveBook(book) {
    if (!book.key) return;

    setSavingBookKey(book.key);

    try {
      const result = await apiRequest("/api/books/saved", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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
      await apiRequest(`/api/books/saved/${book.id}`, {
        method: "DELETE",
      });

      setSavedBooks((current) =>
        current.filter((savedBook) => savedBook.id !== book.id)
      );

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
      {/* Resource navigation and search.
          Main navigation is provided by the shared Navbar in layout.js. */}
      {user ? (
        <header className="border-b border-slate-200 bg-white shadow-sm">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <nav
              aria-label="Resource navigation"
              className="flex gap-1"
            >
              {[
                ["browse", "Browse"],
                ["upload", "Upload"],
                ["my-resources", "My Resources"],
              ]
                .filter(([tab]) => tab !== "browse")
                .map(([tab, label]) => (
                  <button
                    key={tab}
                    onClick={() => {
                      setActiveTab(tab);

                      if (tab === "my-resources") {
                        loadMyResources();
                        loadSavedBooks();
                      }
                    }}
                    className={`border-b-2 px-3 py-2 text-sm font-semibold ${
                      activeTab === tab
                        ? "border-emerald-700 text-emerald-800"
                        : "border-transparent text-slate-700 hover:text-emerald-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
            </nav>

            <form
              className="flex min-w-44 flex-1 sm:max-w-xs"
              onSubmit={handleGlobalSearch}
            >
              <input
                className="w-full rounded-full border border-transparent bg-[#f2f0e8] px-4 py-2 text-sm outline-none focus:border-emerald-600"
                aria-label="Search resources"
                placeholder="Search notes, books, lectures..."
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
              />
            </form>
          </div>
        </header>
      ) : null}

      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
        {notice ? (
          <div
            className={`mb-5 rounded-lg px-4 py-3 text-sm ${
              noticeIsError
                ? "bg-red-100 text-red-800"
                : "bg-green-100 text-green-800"
            }`}
          >
            {notice}
          </div>
        ) : null}

        {checkingSession ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            Checking your sign-in…
          </section>
        ) : !user ? (
          <section className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow-sm">
            <h1 className="text-xl font-semibold">
              {authMode === "login"
                ? "Sign in to Campus Companion"
                : "Create a student account"}
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Sign in to browse, upload, and manage academic resources.
            </p>

            <form className="mt-5 space-y-3" onSubmit={handleAuth}>
              {authMode === "register" ? (
                <>
                  <label className="block text-sm font-medium">
                    Name
                    <input
                      className={`${inputClass} mt-1`}
                      name="name"
                      required
                      maxLength={100}
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Student ID (optional)
                    <input
                      className={`${inputClass} mt-1`}
                      name="studentId"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Department (optional)
                    <input
                      className={`${inputClass} mt-1`}
                      name="department"
                    />
                  </label>
                </>
              ) : null}

              <label className="block text-sm font-medium">
                Email
                <input
                  className={`${inputClass} mt-1`}
                  name="email"
                  type="email"
                  required
                />
              </label>

              <label className="block text-sm font-medium">
                Password
                <input
                  className={`${inputClass} mt-1`}
                  name="password"
                  type="password"
                  required
                  minLength={8}
                />
              </label>

              <button
                className={buttonClass}
                disabled={authBusy}
                type="submit"
              >
                {authBusy
                  ? "Please wait…"
                  : authMode === "login"
                    ? "Sign in"
                    : "Create account"}
              </button>
            </form>

            <button
              className="mt-4 text-sm text-emerald-800 underline"
              onClick={() =>
                setAuthMode(
                  authMode === "login" ? "register" : "login"
                )
              }
            >
              {authMode === "login"
                ? "Need an account? Register"
                : "Already have an account? Sign in"}
            </button>
          </section>
        ) : activeTab === "browse" ? (
          <>
            <div className="mb-6">
              <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
                Discover
              </p>

              <h1 className="mt-1 text-3xl font-bold tracking-tight">
                Browse resources
              </h1>

              <p className="mt-2 text-sm text-slate-600">
                Find study materials shared by students across your campus.
              </p>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
              <aside className="rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="font-semibold">Filter resources</h2>

                <form
                  className="mt-4 space-y-4"
                  onSubmit={handleSearch}
                >
                  <label className="block text-sm font-medium">
                    Course
                    <select
                      className={`${inputClass} mt-1`}
                      value={courseCode}
                      onChange={(event) =>
                        setCourseCode(event.target.value)
                      }
                    >
                      <option value="">Any course</option>

                      {courses.map((course) => (
                        <option key={course.id} value={course.code}>
                          {course.code}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-sm font-medium">
                    Type
                    <select
                      className={`${inputClass} mt-1`}
                      value={resourceType}
                      onChange={(event) =>
                        setResourceType(event.target.value)
                      }
                    >
                      <option value="">All types</option>

                      {RESOURCE_TYPES.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-sm font-medium">
                    Order
                    <select
                      className={`${inputClass} mt-1`}
                      value={sort}
                      onChange={(event) => setSort(event.target.value)}
                    >
                      <option value="newest">Newest first</option>
                      <option value="oldest">Oldest first</option>
                      <option value="title">Title</option>
                    </select>
                  </label>

                  <button className={`${buttonClass} w-full`} type="submit">
                    Apply filters
                  </button>

                  <button
                    className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
                    type="button"
                    onClick={() => {
                      setKeyword("");
                      setCourseCode("");
                      setResourceType("");
                      setSort("newest");

                      loadResources({
                        keyword: "",
                        courseCode: "",
                        type: "",
                        sort: "newest",
                      });
                    }}
                  >
                    Clear filters
                  </button>
                </form>
              </aside>

              <section>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Quick resource type filters"
                  >
                    {[
                      ["", "All"],
                      ["LECTURE_NOTE", "Lecture notes"],
                      ["SLIDES", "Slides"],
                      ["PAST_PAPER", "Past papers"],
                    ].map(([type, label]) => (
                      <button
                        key={label}
                        onClick={() => {
                          setResourceType(type);
                          loadResources({ type });
                        }}
                        className={`rounded-full px-4 py-2 text-sm font-semibold ${
                          resourceType === type
                            ? "bg-emerald-800 text-white"
                            : "bg-white text-slate-700 hover:bg-emerald-50"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <p className="text-sm text-slate-600">
                    {resourceTotal} resource
                    {resourceTotal === 1 ? "" : "s"}
                  </p>
                </div>

                {isLoadingResources ? (
                  <p className="rounded-xl bg-white p-5 text-sm text-slate-600">
                    Loading resources…
                  </p>
                ) : null}

                {!isLoadingResources && resources.length === 0 ? (
                  <p className="rounded-xl bg-white p-6 text-sm text-slate-600">
                    No resources found. Try different filters or upload the
                    first one.
                  </p>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {resources.map((resource) => (
                    <ResourceCard
                      key={resource.id}
                      resource={resource}
                      user={user}
                      onChanged={loadResources}
                      onMessage={(text, isError = false) => {
                        setNotice(text);
                        setNoticeIsError(isError);
                      }}
                    />
                  ))}
                </div>
              </section>
            </div>

            <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-emerald-800">
                    Open Library
                  </p>

                  <h2 className="text-xl font-bold">
                    Find a book reference
                  </h2>

                  <p className="mt-1 text-sm text-slate-600">
                    Saved books are private to your account and do not appear
                    in the shared repository.
                  </p>
                </div>
              </div>

              <form
                className="mt-4 flex flex-col gap-2 sm:flex-row"
                onSubmit={handleBookSearch}
              >
                <input
                  className={inputClass}
                  value={bookQuery}
                  onChange={(event) => setBookQuery(event.target.value)}
                  placeholder="Search by book title or author"
                />

                <button
                  className={buttonClass}
                  disabled={isSearchingBooks}
                  type="submit"
                >
                  {isSearchingBooks ? "Searching…" : "Search books"}
                </button>
              </form>

              {bookMessage ? (
                <p className="mt-3 text-sm text-slate-600">
                  {bookMessage}
                </p>
              ) : null}

              {books.length ? (
                <ul className="mt-3 divide-y divide-slate-100">
                  {books.map((book) => (
                    <li
                      className="flex items-center justify-between gap-4 py-3"
                      key={book.key || book.title}
                    >
                      <div>
                        <p className="font-semibold">{book.title}</p>

                        <p className="text-sm text-slate-600">
                          {book.authors.join(", ") || "Author not listed"}
                          {book.firstPublishYear
                            ? ` · ${book.firstPublishYear}`
                            : ""}
                        </p>
                      </div>

                      <button
                        className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50"
                        disabled={
                          !book.key ||
                          savingBookKey === book.key ||
                          savedBooks.some(
                            (savedBook) => savedBook.key === book.key
                          )
                        }
                        onClick={() => handleSaveBook(book)}
                        type="button"
                      >
                        {savingBookKey === book.key
                          ? "Saving…"
                          : savedBooks.some(
                                (savedBook) => savedBook.key === book.key
                              )
                            ? "Saved"
                            : "Save book"}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          </>
        ) : activeTab === "upload" ? (
          <section className="mx-auto max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
              Contribute
            </p>

            <h1 className="mt-1 text-3xl font-bold tracking-tight">
              Upload a resource
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Share notes and learning materials with everyone in your campus
              community.
            </p>

            <form className="mt-6 space-y-5" onSubmit={handleUpload}>
              <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-800/30 bg-white p-6 text-center hover:border-emerald-700">
                <span className="text-lg font-semibold">
                  Choose a file to upload
                </span>

                <span className="mt-1 text-sm text-slate-500">
                  PDF, Office, text, or image · up to 10 MB
                </span>

                <input
                  className="mt-4 max-w-full text-sm"
                  name="file"
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg"
                />
              </label>

              <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
                <label className="block text-sm font-medium">
                  Title
                  <input
                    className={`${inputClass} mt-1`}
                    name="title"
                    required
                    maxLength={200}
                    placeholder="Give your resource a clear title"
                  />
                </label>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Course{" "}
                    <span className="font-normal text-slate-500">
                      (optional)
                    </span>

                    <input
                      className={`${inputClass} mt-1`}
                      name="courseCode"
                      maxLength={100}
                      placeholder="Enter a course code or name"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Type

                    <select
                      className={`${inputClass} mt-1`}
                      name="type"
                      defaultValue="LECTURE_NOTE"
                    >
                      {RESOURCE_TYPES.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="mt-4 block text-sm font-medium">
                  Description{" "}
                  <span className="font-normal text-slate-500">
                    (optional)
                  </span>

                  <textarea
                    className={`${inputClass} mt-1`}
                    name="description"
                    rows={4}
                    maxLength={5000}
                    placeholder="Add details that help other students find and use this resource"
                  />
                </label>

                <div className="mt-5 flex justify-end gap-2">
                  <button
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
                    type="reset"
                  >
                    Clear
                  </button>

                  <button className={buttonClass} type="submit">
                    Upload resource
                  </button>
                </div>
              </div>
            </form>
          </section>
        ) : (
          <section>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
              Your account
            </p>

            <h1 className="mt-1 text-3xl font-bold tracking-tight">
              My Resources
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Manage your uploads and personal book list.
            </p>

            <div className="mt-5 flex gap-5 border-b border-slate-300">
              {[
                ["uploads", "Uploads"],
                ["saved", "Saved books"],
              ].map(([tab, label]) => (
                <button
                  key={tab}
                  onClick={() => setMyResourcesView(tab)}
                  className={`border-b-2 px-1 py-3 text-sm font-semibold ${
                    myResourcesView === tab
                      ? "border-emerald-800 text-emerald-800"
                      : "border-transparent text-slate-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {myResourcesView === "uploads" ? (
              <div className="mt-5 space-y-3">
                {myResources.length === 0 ? (
                  <div className="rounded-2xl bg-white p-6 text-sm text-slate-600">
                    You have not uploaded any resources yet.
                  </div>
                ) : (
                  myResources.map((resource) => (
                    <ResourceCard
                      key={resource.id}
                      resource={resource}
                      user={user}
                      onChanged={() =>
                        Promise.all([
                          loadMyResources(),
                          loadResources(),
                        ])
                      }
                      onMessage={(text, isError = false) => {
                        setNotice(text);
                        setNoticeIsError(isError);
                      }}
                    />
                  ))
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl bg-white p-5 shadow-sm">
                {savedBooks.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    No saved books yet. Search for a book in Browse.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {savedBooks.map((book) => (
                      <li
                        className="flex flex-wrap items-start justify-between gap-4 py-4"
                        key={book.id}
                      >
                        <div>
                          <p className="font-semibold">{book.title}</p>

                          {book.details ? (
                            <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                              {book.details}
                            </p>
                          ) : null}

                          <a
                            className="mt-2 inline-block text-sm font-semibold text-emerald-800 underline"
                            href={book.bookUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open book reference
                          </a>
                        </div>

                        <button
                          className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                          disabled={deletingBookId === book.id}
                          onClick={() => handleDeleteSavedBook(book)}
                          type="button"
                        >
                          {deletingBookId === book.id
                            ? "Removing…"
                            : "Remove"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function ResourceCard({ resource, user, onChanged, onMessage }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const canManage =
    user.id === resource.uploader.id || user.role === "ADMIN";

  const isSavedLibraryBook =
    resource.type === "BOOK_REFERENCE" &&
    resource.fileUrl.startsWith("https://openlibrary.org/");

  const hasUploadedFile =
    resource.fileUrl === `/api/resources/${resource.id}/download`;

  const typeLabel =
    RESOURCE_TYPES.find(([value]) => value === resource.type)?.[1] ||
    "Resource";

  const uploadedDate = new Date(resource.createdAt).toLocaleDateString();

  const fileSize = resource.fileSize
    ? `${(resource.fileSize / (1024 * 1024)).toFixed(1)} MB`
    : "Reference";

  async function saveChanges(event) {
    event.preventDefault();

    setSaving(true);

    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());

    try {
      await apiRequest(`/api/resources/${resource.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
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
      await apiRequest(`/api/resources/${resource.id}`, {
        method: "DELETE",
      });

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
          <label className="block text-sm font-medium">
            Title
            <input
              className={`${inputClass} mt-1`}
              name="title"
              defaultValue={resource.title}
              required
              maxLength={200}
            />
          </label>

          <label className="block text-sm font-medium">
            Description
            <textarea
              className={`${inputClass} mt-1`}
              name="description"
              defaultValue={resource.description || ""}
              maxLength={5000}
            />
          </label>

          <label className="block text-sm font-medium">
            Type
            <select
              className={`${inputClass} mt-1`}
              name="type"
              defaultValue={resource.type}
            >
              {RESOURCE_TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium">
            Course code (leave empty for no course)
            <input
              className={`${inputClass} mt-1`}
              name="courseCode"
              defaultValue={resource.course?.code || ""}
            />
          </label>

          <div className="flex gap-2">
            <button className={buttonClass} disabled={saving} type="submit">
              Save
            </button>

            <button
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              type="button"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex-1">
            <div className="mb-3 flex h-24 items-end rounded-xl bg-gradient-to-br from-emerald-50 to-slate-100 p-4">
              <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-emerald-900">
                {typeLabel}
              </span>
            </div>

            <h3 className="line-clamp-2 font-semibold leading-snug">
              {resource.title}
            </h3>

            <p className="mt-2 text-xs text-slate-500">
              {resource.course?.code || "General"} · by{" "}
              {resource.uploader.name}
            </p>

            {resource.description ? (
              <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                {resource.description}
              </p>
            ) : null}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">
              {uploadedDate} · {fileSize}
            </span>

            {isSavedLibraryBook ? (
              <a
                className="shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                href={resource.fileUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open
              </a>
            ) : hasUploadedFile ? (
              <a
                className="shrink-0 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                href={`/api/resources/${resource.id}/download`}
              >
                Download
              </a>
            ) : (
              <span
                className="shrink-0 cursor-not-allowed rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500"
                title="This demo resource has no attached file. Upload a real file to test downloads."
              >
                File unavailable
              </span>
            )}
          </div>

          {canManage && !isSavedLibraryBook ? (
            <div className="mt-3 flex gap-4 text-sm">
              <button
                className="text-emerald-800 underline"
                onClick={() => setEditing(true)}
              >
                Edit details
              </button>

              <button
                className="text-red-700 underline"
                onClick={deleteResource}
              >
                Delete
              </button>
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}
