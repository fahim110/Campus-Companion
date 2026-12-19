
"use client";

import { useEffect, useState } from "react";

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState({
    status: "",
    priority: "",
    courseId: "",
  });

  const [form, setForm] = useState({
    title: "",
    description: "",
    dueAt: "",
    priority: "MEDIUM",
    status: "TODO",
    courseId: "",
  });

  const [editingId, setEditingId] = useState(null);

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Something went wrong.");
    }

    return result;
  }

  async function loadTasks() {
    try {
      setLoading(true);

      const params = new URLSearchParams();

      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });

      const result = await apiRequest(
        `/api/tasks?${params.toString()}`
      );

      setTasks(result.data || []);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadCourses() {
    try {
      const result = await apiRequest("/api/resources/filters");
      setCourses(result.courses || []);
    } catch (error) {
      console.error("Course loading failed:", error);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  useEffect(() => {
    loadTasks();
  }, [filters]);

  function resetForm() {
    setForm({
      title: "",
      description: "",
      dueAt: "",
      priority: "MEDIUM",
      status: "TODO",
      courseId: "",
    });
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      const body = {
        ...form,
        dueAt: new Date(form.dueAt).toISOString(),
        courseId: form.courseId || null,
      };

      if (editingId) {
        await apiRequest(`/api/tasks/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setNotice("Task updated successfully.");
      } else {
        await apiRequest("/api/tasks", {
          method: "POST",
          body: JSON.stringify(body),
        });
        setNotice("Task created successfully.");
      }

      resetForm();
      await loadTasks();
    } catch (error) {
      setNotice(error.message);
    }
  }

  function handleEdit(task) {
    setEditingId(task.id);

    setForm({
      title: task.title,
      description: task.description || "",
      dueAt: task.dueAt
        ? new Date(task.dueAt).toISOString().slice(0, 16)
        : "",
      priority: task.priority,
      status: task.status,
      courseId: task.courseId ? String(task.courseId) : "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    try {
      await apiRequest(`/api/tasks/${id}`, {
        method: "DELETE",
      });

      setNotice("Task deleted successfully.");
      await loadTasks();
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function handleStatusChange(task, status) {
    try {
      await apiRequest(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });

      setNotice("Task status updated.");
      await loadTasks();
    } catch (error) {
      setNotice(error.message);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">
              CAMPUS COMPANION
            </p>
            <h1 className="mt-2 text-3xl font-bold">
              My Tasks
            </h1>
            <p className="mt-2 text-slate-500">
              Organize your academic tasks and deadlines.
            </p>
          </div>

          <a
            href="/"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-white"
          >
            Back to Home
          </a>
        </div>

        {notice && (
          <div className="mb-5 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            {notice}
          </div>
        )}

        <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold">
            {editingId ? "Edit Task" : "Create New Task"}
          </h2>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <input
              required
              placeholder="Task title"
              value={form.title}
              onChange={(e) =>
                setForm({ ...form, title: e.target.value })
              }
              className="rounded-lg border border-slate-300 p-3"
            />

            <input
              type="datetime-local"
              required
              value={form.dueAt}
              onChange={(e) =>
                setForm({ ...form, dueAt: e.target.value })
              }
              className="rounded-lg border border-slate-300 p-3"
            />

            <textarea
              placeholder="Description"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="rounded-lg border border-slate-300 p-3 sm:col-span-2"
              rows={3}
            />

            <select
              value={form.priority}
              onChange={(e) =>
                setForm({ ...form, priority: e.target.value })
              }
              className="rounded-lg border border-slate-300 p-3"
            >
              <option value="LOW">Low Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="HIGH">High Priority</option>
            </select>

            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value })
              }
              className="rounded-lg border border-slate-300 p-3"
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Completed</option>
            </select>

            <select
              value={form.courseId}
              onChange={(e) =>
                setForm({ ...form, courseId: e.target.value })
              }
              className="rounded-lg border border-slate-300 p-3 sm:col-span-2"
            >
              <option value="">No Course Selected</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} - {course.name}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
              >
                {editingId ? "Update Task" : "Create Task"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-300 px-6 py-3"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="mb-6 grid gap-3 sm:grid-cols-3">
          <select
            value={filters.status}
            onChange={(e) =>
              setFilters({ ...filters, status: e.target.value })
            }
            className="rounded-lg border border-slate-300 bg-white p-3"
          >
            <option value="">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Completed</option>
          </select>

          <select
            value={filters.priority}
            onChange={(e) =>
              setFilters({ ...filters, priority: e.target.value })
            }
            className="rounded-lg border border-slate-300 bg-white p-3"
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>

          <select
            value={filters.courseId}
            onChange={(e) =>
              setFilters({ ...filters, courseId: e.target.value })
            }
            className="rounded-lg border border-slate-300 bg-white p-3"
          >
            <option value="">All Courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.code}
              </option>
            ))}
          </select>
        </section>

        <section>
          <h2 className="mb-4 text-xl font-semibold">
            Task List ({tasks.length})
          </h2>

          {loading ? (
            <p className="py-8 text-center text-slate-500">
              Loading tasks...
            </p>
          ) : tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              No tasks found. Create your first academic task above.
            </div>
          ) : (
            <div className="grid gap-4">
              {tasks.map((task) => (
                <article
                  key={task.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-semibold">
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="mt-2 text-sm text-slate-600">
                          {task.description}
                        </p>
                      )}

                      <p className="mt-3 text-sm text-slate-500">
                        Due: {new Date(task.dueAt).toLocaleString()}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Course: {task.course?.code || "No course"}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">
                          {task.priority}
                        </span>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                          {task.status.replace("_", " ")}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <select
                        aria-label="Change task status"
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task, e.target.value)
                        }
                        className="rounded-lg border border-slate-300 p-2 text-sm"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="DONE">Completed</option>
                      </select>

                      <button
                        onClick={() => handleEdit(task)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(task.id)}
                        className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
