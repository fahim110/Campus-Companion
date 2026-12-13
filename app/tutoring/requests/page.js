
"use client";

import { useEffect, useState } from "react";
import PeerNavbar from "@/components/PeerNavbar";

// Main My Requests Page
export default function MyRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("received");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  // Load User and Requests
  useEffect(() => {
    async function loadData() {
      try {
        const [userResponse, requestResponse] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/requests", { cache: "no-store" }),
        ]);

        const userData = await userResponse.json();
        const requestData = await requestResponse.json();

        if (!userResponse.ok || !requestResponse.ok) {
          setMessage("Unable to load your requests.");
          return;
        }

        setUser(userData.user);
        setRequests(requestData);
      } catch (error) {
        console.error("Loading requests failed:", error);
        setMessage("Something went wrong while loading requests.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // Separate Sent and Received Requests
  const receivedRequests = requests.filter(
    (request) => request.tutor?.user?.id === user?.id
  );

  const sentRequests = requests.filter(
    (request) => request.studentId === user?.id
  );

  const displayedRequests =
    activeTab === "received" ? receivedRequests : sentRequests;

  // Update Request Status
  async function updateRequest(id, status) {
    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || "Unable to update request.");
        return;
      }

      setRequests((previous) =>
        previous.map((request) =>
          request.id === id
            ? { ...request, status: data.request.status }
            : request
        )
      );
    } catch (error) {
      console.error("Update request failed:", error);
      alert("Something went wrong.");
    }
  }

  // Cancel Request
  async function cancelRequest(id) {
    if (!window.confirm("Are you sure you want to cancel this request?")) {
      return;
    }

    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || "Unable to cancel request.");
        return;
      }

      setRequests((previous) =>
        previous.map((request) =>
          request.id === id
            ? { ...request, status: "CANCELLED" }
            : request
        )
      );
    } catch (error) {
      console.error("Cancel request failed:", error);
      alert("Something went wrong.");
    }
  }

  // Format Date
  function formatDate(date) {
    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  // Status Styling
  function getStatusStyle(status) {
    const styles = {
      PENDING: "bg-yellow-100 text-yellow-800",
      ACCEPTED: "bg-green-100 text-green-800",
      REJECTED: "bg-red-100 text-red-800",
      COMPLETED: "bg-blue-100 text-blue-800",
      CANCELLED: "bg-gray-100 text-gray-700",
    };

    return styles[status] || "bg-gray-100 text-gray-700";
  }

  return (
    <main className="min-h-screen bg-[#f0f0e6] text-[#303831]">
      {/* Navigation Bar */}
      <PeerNavbar />

      {/* Account Content */}
      <section className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-10">
        <p className="text-sm-20 font-bold  tracking-wide text-[#00634c]">
          Manage your tutoring requests.
        </p>

        {/* Tabs */}
        <div className="mt-5 flex gap-8 border-b border-[#d4d4ca]">
          <button
            onClick={() => setActiveTab("received")}
            className={`border-b-2 px-1 pb-4 text-sm font-semibold ${
              activeTab === "received"
                ? "border-[#00634c] text-[#00634c]"
                : "border-transparent text-gray-600"
            }`}
          >
            Tutor Request
          </button>

          <button
            onClick={() => setActiveTab("sent")}
            className={`border-b-2 px-1 pb-4 text-sm font-semibold ${
              activeTab === "sent"
                ? "border-[#00634c] text-[#00634c]"
                : "border-transparent text-gray-600"
            }`}
          >
            Tutoring Request
          </button>
        </div>

        {/* Request List */}
        <div className="mt-6 space-y-4">
          {loading ? (
            <div className="rounded-3xl bg-white p-8 text-gray-600">
              Loading requests...
            </div>
          ) : message ? (
            <div className="rounded-3xl bg-white p-8 text-red-600">
              {message}
            </div>
          ) : displayedRequests.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-gray-600">
              {activeTab === "received"
                ? "You have not received any tutoring requests yet."
                : "You have not sent any tutoring requests yet."}
            </div>
          ) : (
            displayedRequests.map((request) => (
              <div
                key={request.id}
                className="rounded-2xl border border-[#e8e8df] bg-white p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#172033]">
                      {request.subject}
                    </h2>

                    <p className="mt-1 text-sm text-gray-600">
                      {request.course}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                      request.status
                    )}`}
                  >
                    {request.status}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-sm text-gray-600">
                  <p>
                    <strong>
                      {activeTab === "received" ? "Student: " : "Tutor: "}
                    </strong>
                    {activeTab === "received"
                      ? request.student?.name
                      : request.tutor?.user?.name}
                  </p>

                  <p>
                    <strong>Preferred date:</strong>{" "}
                    {formatDate(request.preferredDate)}
                  </p>

                  <p>
                    <strong>Preferred time:</strong> {request.preferredTime}
                  </p>

                  <p>
                    <strong>Duration:</strong> {request.durationMinutes} minutes
                  </p>

                  <p>
                    <strong>Meeting format:</strong>{" "}
                    {request.meetingFormat === "ONLINE"
                      ? "Online"
                      : "In-person"}
                  </p>

                  <p>
                    <strong>Description:</strong> {request.description}
                  </p>
                </div>

                {/* Request Actions */}
                <div className="mt-5 flex flex-wrap gap-3">
                  {activeTab === "received" &&
                    request.status === "PENDING" && (
                      <>
                        <button
                          onClick={() =>
                            updateRequest(request.id, "ACCEPTED")
                          }
                          className="rounded-lg bg-[#00634c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004f3c]"
                        >
                          Accept
                        </button>

                        <button
                          onClick={() =>
                            updateRequest(request.id, "REJECTED")
                          }
                          className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                        >
                          Reject
                        </button>
                      </>
                    )}

                  {activeTab === "received" &&
                    request.status === "ACCEPTED" && (
                      <button
                        onClick={() =>
                          updateRequest(request.id, "COMPLETED")
                        }
                        className="rounded-lg bg-[#00634c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004f3c]"
                      >
                        Mark as Completed
                      </button>
                    )}

                  {activeTab === "sent" &&
                    request.status === "PENDING" && (
                      <button
                        onClick={() => cancelRequest(request.id)}
                        className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                      >
                        Cancel Request
                      </button>
                    )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
