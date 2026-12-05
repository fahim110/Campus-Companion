import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req) {
  const body = await req.json();
  const tutor = await prisma.tutorProfile.create({ data: body });
  return NextResponse.json(tutor, { status: 201 });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const subject = searchParams.get("subject") ?? "";
  const course = searchParams.get("course") ?? "";
  const tutors = await prisma.tutorProfile.findMany({
    where: { subjects: { contains: subject }, courses: { contains: course } },
    include: { user: { select: { name: true } } },
  });
  return NextResponse.json(tutors);
}