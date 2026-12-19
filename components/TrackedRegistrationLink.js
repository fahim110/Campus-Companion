"use client";

export default function TrackedRegistrationLink({
  opportunityId,
  registrationUrl,
}) {
  async function trackClick() {
    try {
      await fetch(`/api/opportunities/${opportunityId}/register-click`, {
        method: "POST",
      });
    } catch (error) {
      console.error("Could not track registration click:", error);
    }
  }

  return (
    <a
      href={registrationUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={trackClick}
      className="inline-block rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
    >
      Register Now
    </a>
  );
}