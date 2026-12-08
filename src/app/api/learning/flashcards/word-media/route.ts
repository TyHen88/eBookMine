import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authHelpers";
import { enrichWordForFlashcard } from "@/lib/learning/wordMediaService";

export const dynamic = "force-dynamic";

/**
 * GET /api/learning/flashcards/word-media?word=serendipity
 * Uses free keyless APIs (Openverse, Wikipedia, Wikimedia Commons, Free Dictionary API)
 * to fetch a visual image, phonetic IPA, audio pronunciation, and definition for a word.
 */
export async function GET(req: NextRequest) {
  const { response } = await requireUser();
  if (response) return response;

  const word = req.nextUrl.searchParams.get("word")?.trim();
  if (!word) {
    return NextResponse.json({ error: "Missing word query parameter" }, { status: 400 });
  }

  const enriched = await enrichWordForFlashcard(word, { includeImages: true });
  return NextResponse.json({ media: enriched });
}
