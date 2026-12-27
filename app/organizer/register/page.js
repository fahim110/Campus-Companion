
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function OrganizerRegisterPage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    organizationName: "",
    organizationType: "",
    website: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const response = await fetch("/api/auth/organizer-register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Registration failed.");
      }

      setMessage(
        "Your organizer registration has been submitted successfully. Please wait for admin approval."
      );

      setFormData({
        name: "",
        email: "",
        password: "",
        organizationName: "",
        organizationType: "",
        website: "",
      });

    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
     <>
    <header className="sticky top-0 z-50 border-b border-[#e5e5dc] bg-white">
  <div className="mx-auto flex min-h-[64px] w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-6 lg:px-8">
    <div className="flex min-w-0 items-center gap-3 sm:gap-6">
      <Link
        href="/"
        className="shrink-0 text-center text-lg font-extrabold leading-5 text-[#00634c] sm:text-xl"
      >
        Campus
        <br />
        Companion
      </Link>
    </div>
  </div>
</header>
    <main className="min-h-screen bg-[#f4f2eb] px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-xl">
  

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold">
            Organizer Registration
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            Register your organization to publish opportunities on Campus Companion.
            Your account will require admin approval.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Full Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                maxLength={100}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Your full name"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Email *
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Password *
              </label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={8}
                maxLength={72}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="At least 8 characters"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Organization Name *
              </label>
              <input
                type="text"
                name="organizationName"
                value={formData.organizationName}
                onChange={handleChange}
                required
                maxLength={191}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Your organization name"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Organization Type *
              </label>
              <select
                name="organizationType"
                value={formData.organizationType}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select organization type</option>
                <option value="DEPARTMENT">Department</option>
                <option value="CLUB">Club</option>
                <option value="FACULTY">Faculty</option>
                <option value="UNIVERSITY_ORGANIZATION">
                  University Organization
                </option>
                <option value="COMPANY">Company</option>
                <option value="NGO">NGO</option>
                <option value="OTHER_INSTITUTION">Other Institution</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Website (Optional)
              </label>
              <input
                type="url"
                name="website"
                value={formData.website}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="https://example.com"
              />
            </div>

            {message && (
              <div
                className={`rounded-lg p-3 text-sm ${
                  isError
                    ? "bg-red-50 text-red-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {message}
              </div>
            )}

<button
  type="submit"
  disabled={loading}
  className="rounded-lg bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
>
  {loading ? "Creating account..." : "Create account"}
</button>
          </form>

<p className="mt-5 text-sm text-slate-600">
  <Link
    href="/"
    className="text-emerald-800 underline"
  >
    Already have an account? Sign in
  </Link>
</p>
        </div>
      </div>
</main>
  </>
);
}
