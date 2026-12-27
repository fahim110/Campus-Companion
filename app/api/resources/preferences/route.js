import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function GET(request) {
  const { user, error } = await requireRole(["STUDENT"], request);
  if (error) return error;

  try {
    const [selected, courses] = await Promise.all([
      prisma.userCourse.findMany({ where: { userId: user.id }, select: { course: { select: { code: true } } } }),
      prisma.course.findMany({ orderBy: { code: "asc" }, select: { code: true } }),
    ]);
    return NextResponse.json({ courseCodes: selected.map(({ course }) => course.code), interests: user.interests || "", courses: courses.map(({ code }) => code) });
  } catch {
    return NextResponse.json({ error: "Could not load preferences." }, { status: 500 });
  }
}

export async function PATCH(request) {
  const { user, error } = await requireRole(["STUDENT"], request);
  if (error) return error;

  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.courseCodes) || body.courseCodes.length > 20 ||
      body.courseCodes.some((code) => typeof code !== "string" || !code.trim() || code.trim().length > 100) ||
      typeof body.interests !== "string" || body.interests.length > 500) {
    return NextResponse.json({ error: "Provide up to 20 course codes and 500 characters of interests." }, { status: 400 });
  }
  const codes = [...new Set(body.courseCodes.map((code) => code.trim().toUpperCase()))];

  try {
    await prisma.$transaction(async (tx) => {
      const courses = [];
      for (const code of codes) {
        courses.push(await tx.course.upsert({ where: { code }, update: {}, create: { code, name: code }, select: { id: true } }));
      }
      await tx.userCourse.deleteMany({ where: { userId: user.id } });
      if (courses.length) await tx.userCourse.createMany({ data: courses.map(({ id }) => ({ userId: user.id, courseId: id })) });
      await tx.user.update({ where: { id: user.id }, data: { interests: body.interests.trim() || null } });
    });
    return NextResponse.json({ saved: true });
  } catch {
    return NextResponse.json({ error: "Could not save preferences." }, { status: 500 });
  }
}
