import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { RESOURCE_TYPES } from "@/lib/resource-constants";

// Return values that can populate resource search filter controls.
export async function GET(request) {
  const { error } = await requireAuth(request);
  if (error) return error;

  try {
    const courses = await prisma.course.findMany({
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    });

    return NextResponse.json({ courses, types: RESOURCE_TYPES });
  } catch {
    return NextResponse.json({ error: "Could not load resource filters." }, { status: 500 });
  }
}
