import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authHelpers";
import {
  deleteReadingChallenge,
  updateReadingChallenge,
} from "@/lib/challengesService";
import { challengeUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/challenges/[id] — update challenge target, log manual boost, or update status.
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
    const parsed = challengeUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid challenge update",
          details: parsed.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const challenge = await updateReadingChallenge(user.id, id, parsed.data);
    return NextResponse.json({ challenge });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Update failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Challenge not found" ? 404 : 400 }
    );
  }
}

/**
 * DELETE /api/challenges/[id] — remove a reading challenge.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user, response } = await requireUser();
  if (response) return response;

  try {
    const { id } = await params;
    const result = await deleteReadingChallenge(user.id, id);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Delete failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Challenge not found" ? 404 : 400 }
    );
  }
}
