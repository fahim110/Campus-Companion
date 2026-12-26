import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(request) {
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    const [
      verifiedOrganizers,
      publishedOpportunities,
      registrationClicks,
      resources,
      tutors,
      completedTutoringRequests,
      discussionAnswers,
    ] = await Promise.all([
      prisma.organizerProfile.count({ where: { isVerified: true } }),
      prisma.opportunity.count({ where: { isPublished: true } }),
      prisma.opportunityEngagement.count({ where: { type: "REGISTRATION_CLICK" } }),
      prisma.resource.count({
        where: {
          isHidden: false,
          NOT: [
            { fileUrl: { startsWith: "https://example.com/files/" } },
            { AND: [{ type: "BOOK_REFERENCE" }, { fileUrl: { contains: "openlibrary.org" } }] },
          ],
        },
      }),
      prisma.tutorProfile.count({ where: { user: { isActive: true } } }),
      prisma.tutoringRequest.count({ where: { status: "COMPLETED" } }),
      prisma.answer.count({ where: { isHidden: false } }),
    ]);

    return NextResponse.json({
      stats: {
        verifiedOrganizers,
        publishedOpportunities,
        registrationClicks,
        sharedResources: resources,
        activeTutors: tutors,
        completedTutoringRequests,
        discussionAnswers,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not load platform activity." }, { status: 500 });
  }
}
