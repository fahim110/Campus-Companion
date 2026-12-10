import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

const OPEN_LIBRARY_KEY_PATTERN = /^\/(works|books)\/OL[A-Z0-9]+$/;
const MAX_TITLE_LENGTH = 191;

function savedBookResponse(resource) {
  return {
    id: resource.id,
    key: new URL(resource.fileUrl).pathname,
    title: resource.fileName,
    details: resource.description || "",
    bookUrl: resource.fileUrl,
    savedAt: resource.createdAt,
  };
}

// Saved library books are Resource records with the existing BOOK_REFERENCE type.
export async function GET(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  try {
    const resources = await prisma.resource.findMany({
      where: {
        uploaderId: user.id,
        type: "BOOK_REFERENCE",
        fileUrl: { startsWith: "https://openlibrary.org/" },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ books: resources.map(savedBookResponse) });
  } catch {
    return NextResponse.json({ error: "Could not load your saved books." }, { status: 500 });
  }
}

// Save a book from Open Library in the signed-in student's resource library.
export async function POST(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Send a JSON object for the book." }, { status: 400 });
  }

  const key = typeof body.key === "string" ? body.key.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!OPEN_LIBRARY_KEY_PATTERN.test(key)) {
    return NextResponse.json({ error: "This book has an invalid Open Library key." }, { status: 400 });
  }
  if (!title || title.length > MAX_TITLE_LENGTH) {
    return NextResponse.json({ error: "Book title must contain 1 to 191 characters." }, { status: 400 });
  }

  const authors = Array.isArray(body.authors)
    ? body.authors.filter((author) => typeof author === "string").map((author) => author.trim()).filter(Boolean)
    : [];
  const year = Number.isInteger(body.firstPublishYear) ? body.firstPublishYear : null;
  const isbn = typeof body.isbn === "string" ? body.isbn.trim() : "";
  if (authors.length > 20 || authors.join(", ").length > 4000 || isbn.length > 20) {
    return NextResponse.json({ error: "Book details are too long." }, { status: 400 });
  }
  const bookUrl = `https://openlibrary.org${key}`;
  const details = [
    authors.length ? `Authors: ${authors.join(", ")}` : "",
    year ? `First published: ${year}` : "",
    isbn ? `ISBN: ${isbn}` : "",
  ].filter(Boolean).join("\n");

  try {
    const existing = await prisma.resource.findFirst({
      where: { uploaderId: user.id, type: "BOOK_REFERENCE", fileUrl: bookUrl },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: "This book is already in your saved books." }, { status: 409 });
    }

    const resource = await prisma.resource.create({
      data: {
        uploaderId: user.id,
        title,
        description: details || null,
        type: "BOOK_REFERENCE",
        fileUrl: bookUrl,
        fileName: title,
      },
    });

    return NextResponse.json({ book: savedBookResponse(resource) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save this book." }, { status: 500 });
  }
}
