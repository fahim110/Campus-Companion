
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
  const [requestRatings, setRequestRatings] = useState({});
  const [ratingInputs, setRatingInputs] = useState({});
  const [editingRating, setEditingRating] = useState(null);
  const [ratingLoading, setRatingLoading] = useState(false);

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

        // Load existing ratings for completed requests
        const completedRequests = requestData.filter(
          (request) =>
            request.studentId === userData.user.id &&
            request.status === "COMPLETED"
        );

        const ratingResults = await Promise.all(
          completedRequests.map(async (request) => {
            try {
              const response = await fetch(
                `/api/ratings?requestId=${request.id}`,
                { cache: "no-store" }
              );

              const data = await response.json();

              return [request.id, data.rating || null];
            } catch (error) {
              console.error(`Failed to load rating for request ${request.id}:`, error);
              return [request.id, null];
            }
          })
        );

        setRequestRatings(Object.fromEntries(ratingResults));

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

    // Handle Rating Input Changes
    function handleRatingChange(requestId, field, value) {
      setRatingInputs((previous) => ({
        ...previous,
        [requestId]: {
          rating: 5,
          comment: "",
          ...previous[requestId],
          [field]: value,
        },
      }));
    }

    // Submit or Update Rating
    async function submitRating(requestId) {
      const input = ratingInputs[requestId] || {
        rating: 5,
        comment: "",
      };

      if (!input.rating || input.rating < 1 || input.rating > 5) {
        alert("Please select a rating between 1 and 5.");
        return;
      }

      setRatingLoading(true);

      try {
        const existingRating = requestRatings[requestId];

        const response = await fetch(
          existingRating
            ? `/api/ratings/${existingRating.id}`
            : "/api/ratings",
          {
            method: existingRating ? "PUT" : "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(
              existingRating
                ? {
                    rating: Number(input.rating),
                    comment: input.comment,
                  }
                : {
                    requestId,
                    rating: Number(input.rating),
                    comment: input.comment,
                  }
            ),
          }
        );

        const data = await response.json();

        if (!response.ok) {
          alert(data.error || "Unable to submit your review.");
          return;
        }

        const savedRating = data.rating;

        setRequestRatings((previous) => ({
          ...previous,
          [requestId]: savedRating,
        }));

        setRatingInputs((previous) => ({
          ...previous,
          [requestId]: {
            rating: savedRating.rating,
            comment: savedRating.comment || "",
          },
        }));

        setEditingRating(null);

        alert(
          existingRating
            ? "Your review has been updated successfully!"
            : "Thank you! Your review has been submitted."
        );
      } catch (error) {
        console.error("Rating submission failed:", error);
        alert("Something went wrong while submitting your review.");
      } finally {
        setRatingLoading(false);
      }
    }

  // Delete Existing Rating
  async function deleteRating(requestId) {
    const existingRating = requestRatings[requestId];

    if (!existingRating) return;

    if (!window.confirm("Are you sure you want to delete your review?")) {
      return;
    }

    setRatingLoading(true);

    try {
      const response = await fetch(`/api/ratings/${existingRating.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || "Unable to delete your review.");
        return;
      }

      setRequestRatings((previous) => {
        const updated = { ...previous };
        delete updated[requestId];
        return updated;
      });

      setRatingInputs((previous) => {
        const updated = { ...previous };
        delete updated[requestId];
        return updated;
      });

      setEditingRating(null);

      alert("Your review has been deleted successfully!");
    } catch (error) {
      console.error("Rating deletion failed:", error);
      alert("Something went wrong while deleting your review.");
    } finally {
      setRatingLoading(false);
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
                {/* Student Rating & Feedback */}
                {activeTab === "sent" && request.status === "COMPLETED" && (
                  <div className="mt-6 rounded-xl border border-[#e5e5dc] bg-[#fafaf6] p-5">
                    <h3 className="font-semibold text-[#285d49]">
                      Rate Your Tutoring Experience
                    </h3>

                    {requestRatings[request.id] && editingRating !== request.id ? (
                      <>
                        <div className="mt-3">
                          <p className="text-sm font-semibold text-gray-700">
                            Your Rating
                          </p>

                          <div className="mt-1 text-xl text-yellow-500">
                            {"★".repeat(requestRatings[request.id].rating)}
                            {"☆".repeat(5 - requestRatings[request.id].rating)}
                          </div>

                          {requestRatings[request.id].comment && (
                            <p className="mt-2 text-sm text-gray-600">
                              {requestRatings[request.id].comment}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            onClick={() => {
                              setRatingInputs((previous) => ({
                                ...previous,
                                [request.id]: {
                                  rating: requestRatings[request.id].rating,
                                  comment: requestRatings[request.id].comment || "",
                                },
                              }));
                              setEditingRating(request.id);
                            }}
                            className="rounded-lg bg-[#00634c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004f3c]"
                          >
                            Edit Review
                          </button>

                          <button
                            onClick={() => deleteRating(request.id)}
                            disabled={ratingLoading}
                            className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            Delete Review
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="mt-2 text-sm text-gray-600">
                          Share your experience to help other students.
                        </p>

                        {/* Star Selection */}
                        <div className="mt-4">
                          <p className="text-sm font-medium text-gray-700">
                            Your Rating
                          </p>

                          <div className="mt-2 flex gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() =>
                                  handleRatingChange(request.id, "rating", star)
                                }
                                className={`text-3xl transition ${
                                  star <=
                                  (ratingInputs[request.id]?.rating || 5)
                                    ? "text-yellow-500"
                                    : "text-gray-300"
                                }`}
                              >
                                ★
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Feedback Comment */}
                        <div className="mt-4">
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Feedback (Optional)
                          </label>

                          <textarea
                            value={ratingInputs[request.id]?.comment || ""}
                            onChange={(event) =>
                              handleRatingChange(
                                request.id,
                                "comment",
                                event.target.value
                              )
                            }
                            rows={3}
                            maxLength={2000}
                            placeholder="Tell us about your tutoring experience..."
                            className="w-full rounded-xl border border-[#deded4] bg-white px-4 py-3 text-sm outline-none focus:border-[#285d49]"
                          />
                        </div>

                        {/* Form Actions */}
                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            onClick={() => submitRating(request.id)}
                            disabled={ratingLoading}
                            className="rounded-lg bg-[#00634c] px-5 py-2 text-sm font-semibold text-white hover:bg-[#004f3c] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {ratingLoading
                              ? "Saving..."
                              : requestRatings[request.id]
                                ? "Update Review"
                                : "Submit Review"}
                          </button>

                          {editingRating === request.id && (
                            <button
                              onClick={() => setEditingRating(null)}
                              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
