"use client";

import { useState } from "react";

export default function SaveOpportunityButton({ opportunityId }) {
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function toggleSave() {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(
        `/api/opportunities/${opportunityId}/save`,
        {
          method: saved ? "DELETE" : "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update saved status.");
      }

      setSaved(data.saved);
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggleSave}
        disabled={loading}
        className="rounded-lg border border-blue-300 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
      >
        {loading ? "Please wait..." : saved ? "Unsave" : "Save Opportunity"}
      </button>

      {message && (
        <p className="mt-2 text-xs text-gray-600">{message}</p>
      )}
    </div>
  );
}