import { type NextRequest, NextResponse } from "next/server";
import { getComicList } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";

  if (query.length < 3) return NextResponse.json({ results: [] });

  const comics = await getComicList();
  const results = comics
    .filter((comic) =>
      [comic.title, comic.alt_title, comic.author, ...(comic.genres ?? [])]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    )
    .slice(0, 6)
    .map(({ slug, title, thumbnail, latest_chapter }) => ({
      slug,
      title,
      thumbnail,
      latest_chapter,
    }));

  return NextResponse.json({ results });
}
