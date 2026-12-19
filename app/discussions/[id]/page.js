import { Suspense } from "react";
import QuestionDetailsClient from "./QuestionDetailsClient";

export default function QuestionDetailsPage({ params }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f4f2eb]">
          <p className="text-gray-500">Loading question...</p>
        </main>
      }
    >
      <QuestionDetailsClient params={params} />
    </Suspense>
  );
}