import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { rankResourceRecommendations } from "@/lib/resource-recommendations";

export async function GET(request) {
  const { user, error } = await requireRole(["STUDENT"], request);
  if (error) return error;

  try {
    const [courses, views, bookmarks, resources] = await Promise.all([
      prisma.userCourse.findMany({ where: { userId: user.id }, select: { courseId: true, course: { select: { id: true } } } }),
      prisma.resourceView.findMany({
        where: { userId: user.id }, orderBy: { viewedAt: "desc" }, take: 100,
        select: { resourceId: true, resource: { select: { courseId: true, type: true } } },
      }),
      prisma.resourceBookmark.findMany({
        where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100,
        select: { resourceId: true, resource: { select: { courseId: true, type: true } } },
      }),
      prisma.resource.findMany({
        where: {
          isHidden: false,
          uploaderId: { not: user.id },
          NOT: [
            { type: "BOOK_REFERENCE", fileUrl: { contains: "openlibrary.org" } },
            { fileUrl: { startsWith: "https://example.com/files/" } },
          ],
        },
        select: {
          id: true, title: true, description: true, type: true, courseId: true, createdAt: true,
          course: { select: { code: true, name: true } },
        },
      }),
    ]);
    const ranked = rankResourceRecommendations(resources, {
      courses: courses.map(({ courseId }) => ({ id: courseId })), interests: user.interests, views, bookmarks,
    });
    const seenCourses = new Set();
    const recommendations = [];
    for (const { resource, reason } of ranked) {
      if (!resource.course || seenCourses.has(resource.courseId)) continue;
      seenCourses.add(resource.courseId);
      recommendations.push({ code: resource.course.code, reason });
      if (recommendations.length === 8) break;
    }
    return NextResponse.json({ recommendations });
  } catch {
    return NextResponse.json({ error: "Could not load recommendations." }, { status: 500 });
  }
}
