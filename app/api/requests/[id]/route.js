import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(req, { params }) {
  const { id } = await params;
  const request = await prisma.tutoringRequest.findUnique({
    where: { id: Number(id) },
    include: { student: { select: { name: true } }, tutor: true },
  });
  if (!request) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  return NextResponse.json(request);
}

export async function PATCH(req, { params }) {
  const { id } = await params;
  const { status } = await req.json();

  if (!["ACCEPTED", "REJECTED"].includes(status)) {
    return NextResponse.json({ error: "Status must be ACCEPTED or REJECTED" }, { status: 400 });
  }

  const existing = await prisma.tutoringRequest.findUnique({ where: { id: Number(id) } });
  if (!existing) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  if (existing.status !== "PENDING") {
    return NextResponse.json({ error: "Only pending requests can be updated" }, { status: 400 });
  }

  const updated = await prisma.tutoringRequest.update({
    where: { id: Number(id) },
    data: { status },
  });
  return NextResponse.json(updated);
}

export async function DELETE(req, { params }) {
  const { id } = await params;
  const existing = await prisma.tutoringRequest.findUnique({ where: { id: Number(id) } });
  if (!existing) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  if (existing.status !== "PENDING") {
    return NextResponse.json({ error: "Only pending requests can be cancelled" }, { status: 400 });
  }
  await prisma.tutoringRequest.delete({ where: { id: Number(id) } });
  return NextResponse.json({ message: "Request cancelled" });
}