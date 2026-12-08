import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authHelpers";
import {
  createReadingChallenge,
  getUserChallengesData,
} from "@/lib/challengesService";
import { challengeCreateSchema } from "@/lib/validation";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

function isMissingTableError(err: unknown): boolean {
  return (
    Boolean(err) &&
    typeof err === "object" &&
    (err as { code?: string }).code === "P2021"
  );
}

/**
 * GET /api/challenges — fetch reading challenges, presets, and badges.
 */
export async function GET() {
  const { user, response } = await requireUser();
  if (response) return response;

  try {
    const data = await getUserChallengesData(user.id);
    return NextResponse.json(data);
  } catch (err) {
    logger.error("GET /api/challenges failed", err);
    return NextResponse.json(
      { error: "Failed to load reading challenges" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/challenges — join a preset challenge or create a custom one.
 */
export async function POST(req: NextRequest) {
  const { user, response } = await requireUser();
  if (response) return response;

  try {
    const body = await req.json();
    const parsed = challengeCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid challenge configuration",
          details: parsed.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const challenge = await createReadingChallenge(user.id, parsed.data);
    return NextResponse.json({ challenge }, { status: 201 });
  } catch (err: unknown) {
    if (isMissingTableError(err)) {
      return NextResponse.json(
        {
          error:
            "ReadingChallenge table is not migrated yet. Please run: npx prisma db push",
          schemaPending: true,
        },
        { status: 503 }
      );
    }
    logger.error("POST /api/challenges failed", err);
    const msg =
      err instanceof Error ? err.message : "Failed to create challenge";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
