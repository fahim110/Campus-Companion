import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { Resend } from "resend";

async function sendEmail(to, subject, text) {
  if (!process.env.RESEND_API_KEY) return; // email is optional
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({ from: "onboarding@resend.dev", to, subject, text });
  } catch (e) {
    console.log("Email failed:", e.message);
  }
}

export async function POST(req) {
  const { studentId, tutorId, subject, course, description, preferredTime } = await req.json();

  if (!studentId || !tutorId || !subject || !course || !description || !preferredTime) {
    return NextResponse.json({ error: "All fields are required" }, { status: 400 });
  }

  const tutor = await prisma.tutorProfile.findUnique({
    where: { id: Number(tutorId) },
    include: { user: true },
  });
  if (!tutor) return NextResponse.json({ error: "Tutor not found" }, { status: 404 });

  const request = await prisma.tutoringRequest.create({
    data: { studentId: Number(studentId), tutorId: Number(tutorId), subject, course, description, preferredTime },
  });

  await sendEmail(tutor.user.email, "New tutoring request", `You have a new request for ${course}: ${subject}`);

  return NextResponse.json(request, { status: 201 });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const tutorId = searchParams.get("tutorId");
  const studentId = searchParams.get("studentId");

  const where = {};
  if (tutorId) where.tutorId = Number(tutorId);
  if (studentId) where.studentId = Number(studentId);

  const requests = await prisma.tutoringRequest.findMany({
    where,
    include: { student: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(requests);
}