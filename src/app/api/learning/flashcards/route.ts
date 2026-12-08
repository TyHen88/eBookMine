import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authHelpers";
import {
  createFlashcard,
  generateFlashcardsFromBook,
  generateFlashcardsFromHighlights,
  getFlashcardsStudioData,
  reviewFlashcard,
  type FlashcardStatusFilter,
} from "@/lib/learning/learningService";
import {
  flashcardCreateSchema,
  flashcardReviewSchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET /api/learning/flashcards?bookId=...&status=...&search=...
 * Fetch flashcards studio dataset (backward compatible with `{ flashcards }` callers).
 */
export async function GET(req: NextRequest) {
  const { user, response } = await requireUser();
  if (response) return response;

  const bookId = req.nextUrl.searchParams.get("bookId") ?? undefined;
  const rawStatus = req.nextUrl.searchParams.get("status") ?? "all";
  const status = (["all", "due", "learning", "mastered"].includes(rawStatus)
    ? rawStatus
    : "all") as FlashcardStatusFilter;
  const search = req.nextUrl.searchParams.get("search") ?? undefined;

  const data = await getFlashcardsStudioData(user.id, {
    bookId,
    status,
    search,
  });

  return NextResponse.json(data);
}

/**
 * POST /api/learning/flashcards
 * Supports actions: "generate" | "generate_highlights" | "create" | "review"
 */
export async function POST(req: NextRequest) {
  const { user, response } = await requireUser();
  if (response) return response;

  try {
    const body = await req.json();
    const { action, bookId, page } = body;

    if (action === "generate") {
      if (!bookId) {
        return NextResponse.json({ error: "Missing bookId" }, { status: 400 });
      }
      const flashcards = await generateFlashcardsFromBook(user.id, bookId, page);
      return NextResponse.json({ flashcards });
    }

    if (action === "generate_highlights") {
      if (!bookId) {
        return NextResponse.json({ error: "Missing bookId" }, { status: 400 });
      }
      const flashcards = await generateFlashcardsFromHighlights(user.id, bookId);
      return NextResponse.json({ flashcards });
    }

    if (action === "create") {
      const parsed = flashcardCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Invalid flashcard data",
            details: parsed.error.issues.map((i) => i.message),
          },
          { status: 400 }
        );
      }
      const flashcard = await createFlashcard(user.id, parsed.data);
      return NextResponse.json({ flashcard }, { status: 201 });
    }

    if (action === "review") {
      const parsed = flashcardReviewSchema.safeParse(body);
      if (!parsed.success || ![1, 2, 3, 4].includes(parsed.data.rating)) {
        return NextResponse.json(
          { error: "Invalid cardId or rating (1..4)" },
          { status: 400 }
        );
      }
      const updatedCard = await reviewFlashcard(
        user.id,
        parsed.data.cardId,
        parsed.data.rating as 1 | 2 | 3 | 4
      );
      return NextResponse.json({ flashcard: updatedCard });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Flashcards API Error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
