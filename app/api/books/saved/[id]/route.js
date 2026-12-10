import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// Remove a saved book owned by the signed-in user.
export async function DELETE(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Saved book not found." }, { status: 404 });
  }

  try {
    const result = await prisma.resource.deleteMany({
      where: {
        id,
        uploaderId: user.id,
        type: "BOOK_REFERENCE",
        fileUrl: { startsWith: "https://openlibrary.org/" },
      },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "Saved book not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Book removed from your saved books." });
  } catch {
    return NextResponse.json({ error: "Could not remove this book." }, { status: 500 });
  }
}
