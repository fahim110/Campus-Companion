import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

// Search book references through Open Library without storing separate book data.
export async function GET(request) {
  const { error } = await requireAuth(request);
  if (error) return error;

  const params = request.nextUrl.searchParams;
  const query = (params.get("q") ?? "").trim();
  const limit = Math.min(Math.max(Number.parseInt(params.get("limit") ?? "10", 10) || 10, 1), 20);
  if (!query) return NextResponse.json({ error: "Add a search term in q." }, { status: 400 });

  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("fields", "key,title,author_name,first_publish_year,isbn,cover_i");

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "CampusCompanion/1.0 (student project)" },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Open Library could not complete the search." }, { status: 502 });
    }

    const result = await response.json();
    const books = (result.docs ?? []).map((book) => ({
      key: book.key ?? null,
      title: book.title ?? "Untitled",
      authors: book.author_name ?? [],
      firstPublishYear: book.first_publish_year ?? null,
      isbn: book.isbn?.[0] ?? null,
      coverUrl: book.cover_i ? `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg` : null,
    }));

    return NextResponse.json({ query, count: books.length, books });
  } catch {
    return NextResponse.json({ error: "Open Library is temporarily unavailable." }, { status: 502 });
  }
}
