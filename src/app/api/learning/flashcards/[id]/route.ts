import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authHelpers";
import {
  deleteFlashcard,
  updateFlashcard,
} from "@/lib/learning/learningService";
import { flashcardUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/learning/flashcards/[id] — update a user-owned flashcard.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, response } = await requireUser();
  if (response) return response;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = flashcardUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid flashcard update",
          details: parsed.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const flashcard = await updateFlashcard(user.id, id, parsed.data);
    return NextResponse.json({ flashcard });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Update failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Flashcard not found" ? 404 : 400 }
    );
  }
}

/**
 * DELETE /api/learning/flashcards/[id] — delete a user-owned flashcard.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, response } = await requireUser();
  if (response) return response;

  try {
    const { id } = await params;
    const result = await deleteFlashcard(user.id, id);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Delete failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Flashcard not found" ? 404 : 400 }
    );
  }
}
