import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

// GET one tutor
export async function GET(req, { params }) {
  const { id } = await params;
  const tutor = await prisma.tutorProfile.findUnique({
    where: { id: Number(id) },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!tutor) return NextResponse.json({ error: "Tutor not found" }, { status: 404 });
  return NextResponse.json(tutor);
}

// UPDATE tutor
export async function PUT(req, { params }) {
  const { id } = await params;
  const body = await req.json();
  try {
    const tutor = await prisma.tutorProfile.update({
      where: { id: Number(id) },
      data: body,
    });
    return NextResponse.json(tutor);
  } catch (e) {
    return NextResponse.json({ error: "Tutor not found" }, { status: 404 });
  }
}

// DELETE tutor
export async function DELETE(req, { params }) {
  const { id } = await params;
  try {
    await prisma.tutorProfile.delete({ where: { id: Number(id) } });
    return NextResponse.json({ message: "Tutor profile deleted" });
  } catch (e) {
    return NextResponse.json({ error: "Tutor not found, or it still has requests" }, { status: 404 });
  }
}