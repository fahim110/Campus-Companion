
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const FILTERS = ["EVENT", "TASK", "OPPORTUNITY"];

const COLORS = {
  EVENT: "bg-blue-100 text-blue-800 border-blue-200",
  TASK: "bg-purple-100 text-purple-800 border-purple-200",
  OPPORTUNITY: "bg-amber-100 text-amber-800 border-amber-200",
};

function dateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOfWeek(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

function toLocalInput(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");

  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CalendarPage() {
  const [events, setEvents] = useState([]);
  const [currentDate, setCurrentDate] = useState(null);
  const [todayKey, setTodayKey] = useState("");
  const [view, setView] = useState("MONTH");
  const [filters, setFilters] = useState(FILTERS);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  // Google Calendar connection state.
  const [googleStatus, setGoogleStatus] = useState({
    loading: true,
    connected: false,
    account: null,
  });

  const [googleLoading, setGoogleLoading] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    startsAt: "",
    endsAt: "",
    allDay: false,
  });

  // Initialize current date after the component mounts.
  useEffect(() => {
    const today = new Date();
    setCurrentDate(today);
    setTodayKey(dateKey(today));
  }, []);

  // Load calendar data from the API.
  const loadCalendar = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/calendar", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load calendar.");
      }

      setEvents(result.data || []);
    } catch (error) {
      setNotice(error.message);
      setIsError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  // Load Google Calendar connection status.
  const loadGoogleStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/calendar/google/status", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Could not check Google connection."
        );
      }

      setGoogleStatus({
        loading: false,
        connected: result.connected,
        account: result.account,
      });
    } catch (error) {
      console.error("Google Calendar status error:", error);

      setGoogleStatus({
        loading: false,
        connected: false,
        account: null,
      });
    }
  }, []);

  // Check Google connection and handle OAuth callback result.
  useEffect(() => {
    loadGoogleStatus();

    const params = new URLSearchParams(window.location.search);
    const googleResult = params.get("google");

    if (googleResult === "connected") {
      setNotice("Google Calendar connected successfully!");
      setIsError(false);

      window.history.replaceState({}, "", "/calendar");
    } else if (googleResult === "error") {
      setNotice(
        "Google Calendar connection failed. Please try again."
      );
      setIsError(true);

      window.history.replaceState({}, "", "/calendar");
    }
  }, [loadGoogleStatus]);

  // Start Google OAuth connection.
  function handleGoogleConnect() {
    setGoogleLoading(true);
    window.location.href = "/api/calendar/google/connect";
  }

  const filteredEvents = useMemo(
    () => events.filter((event) => filters.includes(event.type)),
    [events, filters]
  );

  // Generate visible calendar dates.
  const visibleDates = useMemo(() => {
    if (!currentDate) return [];

    if (view === "DAY") {
      return [new Date(currentDate)];
    }

    if (view === "WEEK") {
      const first = startOfWeek(currentDate);

      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(first);
        d.setDate(first.getDate() + i);
        return d;
      });
    }

    const first = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      1
    );

    const gridStart = startOfWeek(first);

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [currentDate, view]);

  // Group calendar entries by date.
  const eventsByDate = useMemo(() => {
    const grouped = {};

    filteredEvents.forEach((event) => {
      const key = dateKey(event.startsAt);

      if (!grouped[key]) {
        grouped[key] = [];
      }

      grouped[key].push(event);
    });

    return grouped;
  }, [filteredEvents]);

  function changePeriod(direction) {
    const next = new Date(currentDate);

    if (view === "MONTH") {
      next.setMonth(next.getMonth() + direction);
    } else if (view === "WEEK") {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setDate(next.getDate() + direction);
    }

    setCurrentDate(next);
  }

  function openCreateForm(date = new Date()) {
    setEditingEvent(null);

    setForm({
      title: "",
      description: "",
      startsAt: toLocalInput(date),
      endsAt: "",
      allDay: false,
    });

    setShowForm(true);
    setNotice("");
  }

  function openEditForm(event) {
    setEditingEvent(event);

    setForm({
      title: event.title || "",
      description: event.description || "",
      startsAt: toLocalInput(event.startsAt),
      endsAt: event.endsAt ? toLocalInput(event.endsAt) : "",
      allDay: Boolean(event.allDay),
    });

    setShowForm(true);
    setNotice("");
  }

  // Create or update a custom event.
  async function saveEvent(e) {
    e.preventDefault();
    setNotice("");

    if (!form.startsAt) {
      setNotice("Please select a start date.");
      setIsError(true);
      return;
    }

    const start = new Date(form.startsAt);
    const end = form.endsAt ? new Date(form.endsAt) : null;

    if (isNaN(start.getTime()) || (end && isNaN(end.getTime()))) {
      setNotice("Please enter valid event dates.");
      setIsError(true);
      return;
    }

    if (end && end < start) {
      setNotice("End date cannot be earlier than start date.");
      setIsError(true);
      return;
    }

    const payload = {
      title: form.title,
      description: form.description,
      startsAt: start.toISOString(),
      endsAt: end ? end.toISOString() : null,
      allDay: form.allDay,
    };

    try {
      const url = editingEvent
        ? `/api/calendar/${editingEvent.originalId}`
        : "/api/calendar";

      const response = await fetch(url, {
        method: editingEvent ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not save event.");
      }

      setShowForm(false);
      setEditingEvent(null);
      setNotice(result.message);
      setIsError(false);

      await loadCalendar();
    } catch (error) {
      setNotice(error.message);
      setIsError(true);
    }
  }

  // Delete a custom event.
  async function deleteEvent(event) {
    if (!window.confirm(`Delete "${event.title}"?`)) {
      return;
    }

    try {
      const response = await fetch(
        `/api/calendar/${event.originalId}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not delete event.");
      }

      setNotice(result.message);
      setIsError(false);

      await loadCalendar();
    } catch (error) {
      setNotice(error.message);
      setIsError(true);
    }
  }

  function toggleFilter(type) {
    setFilters((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type]
    );
  }

  // Avoid rendering date-dependent content before initialization.
  const heading = !currentDate
    ? ""
    : view === "MONTH"
      ? currentDate.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        })
      : view === "WEEK"
        ? `${visibleDates[0].toLocaleDateString()} – ${visibleDates[6].toLocaleDateString()}`
        : currentDate.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          });

  if (!currentDate) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading calendar...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">
              Campus Companion
            </p>

            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              Academic & Opportunity Calendar
            </h1>

            <p className="mt-2 text-slate-600">
              Manage your academic events, tasks and opportunities.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100"
            >
              Back to Home
            </a>

            <button
              onClick={() => openCreateForm()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              + New Event
            </button>
          </div>
        </header>

        {/* Notification */}
        {notice && (
          <div
            className={`mb-5 rounded-lg border p-3 text-sm ${
              isError
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-green-200 bg-green-50 text-green-700"
            }`}
          >
            {notice}
          </div>
        )}

        {/* Filters and Views */}
        <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">

            <div className="flex flex-wrap items-center gap-2">
              {FILTERS.map((type) => (
                <label
                  key={type}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={filters.includes(type)}
                    onChange={() => toggleFilter(type)}
                    className="accent-blue-600"
                  />

                  {type === "EVENT"
                    ? "Events"
                    : type === "TASK"
                      ? "Tasks"
                      : "Opportunities"}
                </label>
              ))}
            </div>

            <div className="flex rounded-lg border border-slate-200 p-1">
              {["MONTH", "WEEK", "DAY"].map((item) => (
                <button
                  key={item}
                  onClick={() => setView(item)}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${
                    view === item
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {item.charAt(0) + item.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

          </div>
        </section>

        {/* Calendar */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <h2 className="text-xl font-bold text-slate-900">
              {heading}
            </h2>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  const today = new Date();
                  setCurrentDate(today);
                  setTodayKey(dateKey(today));
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
              >
                Today
              </button>

              <button
                onClick={() => changePeriod(-1)}
                className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50"
                aria-label="Previous period"
              >
                ←
              </button>

              <button
                onClick={() => changePeriod(1)}
                className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50"
                aria-label="Next period"
              >
                →
              </button>
            </div>
          </div>

          {view !== "DAY" && (
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                (day) => (
                  <div
                    key={day}
                    className="p-2 text-center text-xs font-bold text-slate-500 sm:p-3"
                  >
                    {day}
                  </div>
                )
              )}
            </div>
          )}

          {loading ? (
            <p className="p-10 text-center text-slate-500">
              Loading calendar data...
            </p>
          ) : (
            <div
              className={
                view === "DAY"
                  ? "grid grid-cols-1"
                  : "grid grid-cols-7"
              }
            >
              {visibleDates.map((date) => {
                const key = dateKey(date);
                const dayEvents = eventsByDate[key] || [];

                const outsideMonth =
                  view === "MONTH" &&
                  date.getMonth() !== currentDate.getMonth();

                return (
                  <div
                    key={key}
                    className={`min-h-32 border-b border-r border-slate-100 p-2 ${
                      outsideMonth
                        ? "bg-slate-50/70"
                        : "bg-white"
                    } ${view === "DAY" ? "min-h-48" : ""}`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span
                        className={`text-sm font-semibold ${
                          key === todayKey
                            ? "flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white"
                            : outsideMonth
                              ? "text-slate-400"
                              : "text-slate-700"
                        }`}
                      >
                        {date.getDate()}
                      </span>

                      <button
                        onClick={() => openCreateForm(date)}
                        className="rounded px-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                        title="Add event"
                      >
                        +
                      </button>
                    </div>

                    <div className="space-y-1">
                      {dayEvents.map((event) => (
                        <div
                          key={event.id}
                          className={`group rounded-md border px-2 py-1 text-xs ${COLORS[event.type]}`}
                        >
                          <p className="break-words font-semibold">
                            {event.title}
                          </p>

                          {view !== "MONTH" && (
                            <p className="mt-1 opacity-75">
                              {new Date(event.startsAt).toLocaleTimeString(
                                [],
                                {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}
                            </p>
                          )}

                          {event.type === "TASK" && (
                            <p className="mt-1 opacity-75">
                              {event.status?.replace("_", " ")} ·{" "}
                              {event.priority}
                            </p>
                          )}

                          {event.editable && (
                            <div className="mt-1 flex gap-2">
                              <button
                                onClick={() => openEditForm(event)}
                                className="underline"
                              >
                                Edit
                              </button>

                              <button
                                onClick={() => deleteEvent(event)}
                                className="underline"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!loading && filteredEvents.length === 0 && (
            <p className="border-t border-slate-100 p-5 text-center text-sm text-slate-500">
              No calendar entries found for the selected filters.
            </p>
          )}
        </section>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
          {Object.entries(COLORS).map(([type, color]) => (
            <span key={type} className="flex items-center gap-2">
              <span
                className={`h-3 w-3 rounded-sm ${color.split(" ")[0]}`}
              />
              {type.charAt(0) + type.slice(1).toLowerCase()}
            </span>
          ))}
        </div>

        {/* Google Calendar Section */}
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Google Calendar
              </h2>

              <p className="mt-1 text-sm text-slate-600">
                Connect your Google account to integrate your calendar.
              </p>
            </div>

            {googleStatus.loading ? (
              <span className="text-sm text-slate-500">
                Checking connection...
              </span>
            ) : googleStatus.connected ? (
              <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-700">
                Connected
              </span>
            ) : (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-700">
                Not Connected
              </span>
            )}
          </div>

          {googleStatus.connected && googleStatus.account && (
            <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3">
              <p className="text-sm font-medium text-green-800">
                Connected Google account
              </p>

              <p className="mt-1 text-sm text-green-700">
                {googleStatus.account.googleEmail}
              </p>

              {googleStatus.account.connectedAt && (
                <p className="mt-1 text-xs text-green-600">
                  Connected on:{" "}
                  {new Date(
                    googleStatus.account.connectedAt
                  ).toLocaleString()}
                </p>
              )}
            </div>
          )}

          <div className="mt-4">
            <button
              type="button"
              onClick={handleGoogleConnect}
              disabled={googleLoading || googleStatus.loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {googleLoading
                ? "Redirecting to Google..."
                : googleStatus.connected
                  ? "Reconnect Google Account"
                  : "Connect Google Calendar"}
            </button>
          </div>
        </section>
      </div>

      {/* Create / Edit Event Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <form
            onSubmit={saveEvent}
            className="my-8 w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                {editingEvent ? "Edit Event" : "Create New Event"}
              </h2>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-2xl text-slate-400 hover:text-slate-700"
              >
                ×
              </button>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Event Title *
              </label>

              <input
                required
                maxLength={191}
                value={form.title}
                onChange={(e) =>
                  setForm({ ...form, title: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="e.g. CSE471 Project Presentation"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Description
              </label>

              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="Event details..."
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Start Date & Time *
              </label>

              <input
                required
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) =>
                  setForm({ ...form, startsAt: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                End Date & Time
              </label>

              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) =>
                  setForm({ ...form, endsAt: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={(e) =>
                  setForm({ ...form, allDay: e.target.checked })
                }
              />
              All-day event
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {editingEvent ? "Save Changes" : "Create Event"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
