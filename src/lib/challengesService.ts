import { prisma } from "@/lib/db";

export type ChallengeMetric = "books" | "pages" | "minutes" | "streak" | "flashcards";
export type ChallengeBadgeIcon = "trophy" | "flame" | "book" | "zap" | "target" | "star";
export type ChallengeAccentColor = "indigo" | "violet" | "amber" | "emerald" | "rose";

export interface ChallengePreset {
  presetKey: string;
  title: string;
  description: string;
  metric: ChallengeMetric;
  target: number;
  durationDays: number;
  badgeIcon: ChallengeBadgeIcon;
  accentColor: ChallengeAccentColor;
  tag: string;
}

export interface EnrichedChallenge {
  id: string;
  presetKey: string | null;
  title: string;
  description: string | null;
  metric: ChallengeMetric;
  target: number;
  manualBoost: number;
  autoProgress: number;
  current: number;
  percentage: number;
  remaining: number;
  daysLeft: number;
  dailyPaceNeeded: number;
  badgeIcon: ChallengeBadgeIcon;
  accentColor: ChallengeAccentColor;
  status: "active" | "completed" | "archived";
  isCompleted: boolean;
  isExpired: boolean;
  startDate: string;
  endDate: string;
  completedAt: string | null;
}

export interface ChallengeBadge {
  id: string;
  title: string;
  description: string;
  icon: ChallengeBadgeIcon;
  unlocked: boolean;
  progressText: string;
  accentColor: ChallengeAccentColor;
}

export interface ChallengesPayload {
  challenges: EnrichedChallenge[];
  presets: ChallengePreset[];
  badges: ChallengeBadge[];
  summary: {
    activeCount: number;
    completedCount: number;
    currentStreak: number;
    longestStreak: number;
    totalBooksCompleted: number;
    totalPagesRead: number;
    totalFlashcardsReviewed: number;
    earnedBadgesCount: number;
    totalBadgesCount: number;
  };
  schemaPending: boolean;
}

export const CHALLENGE_PRESETS: ChallengePreset[] = [
  {
    presetKey: "streak-7",
    title: "7-Day Reading Flame",
    description: "Read every day for 7 consecutive days to build an unbreakable study habit.",
    metric: "streak",
    target: 7,
    durationDays: 14,
    badgeIcon: "flame",
    accentColor: "amber",
    tag: "Habit Builder",
  },
  {
    presetKey: "pages-100-week",
    title: "100-Page Weekly Sprint",
    description: "Turn through 100 pages in 7 days across any books in your personal library.",
    metric: "pages",
    target: 100,
    durationDays: 7,
    badgeIcon: "zap",
    accentColor: "indigo",
    tag: "Speed Sprint",
  },
  {
    presetKey: "books-3-month",
    title: "3 Books This Month",
    description: "Complete 3 full eBooks within 30 days and expand your mastery library.",
    metric: "books",
    target: 3,
    durationDays: 30,
    badgeIcon: "book",
    accentColor: "violet",
    tag: "Monthly Quest",
  },
  {
    presetKey: "flashcards-30",
    title: "Memory Forge: 30 Cards",
    description: "Review 30 spaced-repetition flashcards to lock in key book insights.",
    metric: "flashcards",
    target: 30,
    durationDays: 14,
    badgeIcon: "star",
    accentColor: "emerald",
    tag: "Memory Mastery",
  },
  {
    presetKey: "focus-300-mins",
    title: "5-Hour Deep Focus",
    description: "Accumulate 300 minutes of focused reading time in the PDF workspace.",
    metric: "minutes",
    target: 300,
    durationDays: 14,
    badgeIcon: "target",
    accentColor: "rose",
    tag: "Deep Work",
  },
  {
    presetKey: "annual-24-books",
    title: "Annual 24-Book Odyssey",
    description: "Read 24 books over the year — two complete volumes every single month.",
    metric: "books",
    target: 24,
    durationDays: 365,
    badgeIcon: "trophy",
    accentColor: "amber",
    tag: "Grand Odyssey",
  },
];

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  return code === "P2021";
}

function calculateStreaks(
  readingLogs: Array<{ date: Date }>,
  progresses: Array<{ lastReadAt: Date }>
): { currentStreak: number; longestStreak: number } {
  const logDates = new Set(
    readingLogs.map((l) => new Date(l.date).toISOString().split("T")[0])
  );
  for (const p of progresses) {
    if (p.lastReadAt) {
      logDates.add(new Date(p.lastReadAt).toISOString().split("T")[0]);
    }
  }

  const todayStr = new Date().toISOString().split("T")[0];
  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;

  const checkDate = new Date();
  for (let i = 0; i < 365; i++) {
    const dStr = checkDate.toISOString().split("T")[0];
    if (logDates.has(dStr)) {
      tempStreak++;
      if (i === 0 || currentStreak === i) currentStreak = tempStreak;
      if (tempStreak > longestStreak) longestStreak = tempStreak;
    } else {
      if (i === 0) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
        if (!logDates.has(yesterday)) currentStreak = 0;
      }
      tempStreak = 0;
    }
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return {
    currentStreak: Math.max(currentStreak, logDates.has(todayStr) ? 1 : 0),
    longestStreak: Math.max(longestStreak, currentStreak),
  };
}

/**
 * Aggregate Reading Challenges, real-time progress, presets, and milestone badges.
 */
export async function getUserChallengesData(userId: string): Promise<ChallengesPayload> {
  const [progresses, readingLogs, reviewedFlashcards] = await Promise.all([
    prisma.readingProgress.findMany({
      where: { userId },
      select: {
        currentPage: true,
        totalPages: true,
        progressPercentage: true,
        lastReadAt: true,
        completedAt: true,
        updatedAt: true,
      },
    }),
    prisma.readingLog.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 365,
    }),
    prisma.flashcard.findMany({
      where: { userId, lastReviewedAt: { not: null } },
      select: { lastReviewedAt: true },
    }),
  ]);

  let schemaPending = false;
  let rawChallenges: Array<{
    id: string;
    userId: string;
    presetKey: string | null;
    title: string;
    description: string | null;
    metric: string;
    target: number;
    manualBoost: number;
    badgeIcon: string;
    accentColor: string;
    status: string;
    startDate: Date;
    endDate: Date;
    completedAt: Date | null;
  }> = [];

  try {
    rawChallenges = await prisma.readingChallenge.findMany({
      where: { userId },
      orderBy: [{ status: "asc" }, { endDate: "asc" }],
    });
  } catch (err) {
    if (isMissingTableError(err)) {
      schemaPending = true;
    } else {
      throw err;
    }
  }

  const { currentStreak, longestStreak } = calculateStreaks(readingLogs, progresses);
  const totalBooksCompleted = progresses.filter((p) => p.progressPercentage >= 100).length;
  const totalPagesRead = progresses.reduce((sum, p) => sum + (p.currentPage || 0), 0);
  const totalFlashcardsReviewed = reviewedFlashcards.length;

  const now = new Date();
  const challenges: EnrichedChallenge[] = [];

  for (const ch of rawChallenges) {
    const start = new Date(ch.startDate);
    const end = new Date(ch.endDate);
    const metric = (ch.metric as ChallengeMetric) || "pages";

    let autoProgress = 0;
    if (metric === "books") {
      autoProgress = progresses.filter((p) => {
        if (p.progressPercentage < 100) return false;
        const doneDate = p.completedAt || p.updatedAt || p.lastReadAt;
        return doneDate >= start && doneDate <= end;
      }).length;
      if (autoProgress === 0 && ch.presetKey === "annual-24-books") {
        autoProgress = totalBooksCompleted;
      }
    } else if (metric === "pages") {
      const logPages = readingLogs
        .filter((l) => l.date >= start && l.date <= end)
        .reduce((sum, l) => sum + l.pagesRead, 0);
      const progressPages = progresses
        .filter((p) => p.lastReadAt >= start && p.lastReadAt <= end)
        .reduce((sum, p) => sum + (p.currentPage || 0), 0);
      autoProgress = Math.max(logPages, progressPages);
    } else if (metric === "minutes") {
      const logMins = readingLogs
        .filter((l) => l.date >= start && l.date <= end)
        .reduce((sum, l) => sum + l.minutes, 0);
      const windowPages = progresses
        .filter((p) => p.lastReadAt >= start && p.lastReadAt <= end)
        .reduce((sum, p) => sum + (p.currentPage || 0), 0);
      autoProgress = Math.max(logMins, Math.round(windowPages * 2.5));
    } else if (metric === "streak") {
      autoProgress = Math.max(currentStreak, longestStreak >= ch.target ? ch.target : currentStreak);
    } else if (metric === "flashcards") {
      autoProgress = reviewedFlashcards.filter(
        (f) => f.lastReviewedAt && f.lastReviewedAt >= start && f.lastReviewedAt <= end
      ).length;
    }

    const current = Math.max(0, autoProgress + (ch.manualBoost || 0));
    const target = Math.max(1, ch.target);
    const percentage = Math.min(100, Math.round((current / target) * 100));
    const remaining = Math.max(0, target - current);
    const msLeft = end.getTime() - now.getTime();
    const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
    const isCompleted = ch.status === "completed" || current >= target;
    const isExpired = !isCompleted && msLeft < 0;
    const dailyPaceNeeded =
      remaining > 0 ? Math.ceil(remaining / Math.max(1, daysLeft)) : 0;

    let effectiveStatus = (ch.status as "active" | "completed" | "archived") || "active";
    let completedAt = ch.completedAt;

    if (effectiveStatus === "active" && current >= target && !schemaPending) {
      effectiveStatus = "completed";
      completedAt = now;
      await prisma.readingChallenge
        .update({
          where: { id: ch.id },
          data: { status: "completed", completedAt: now },
        })
        .catch(() => {});
    }

    challenges.push({
      id: ch.id,
      presetKey: ch.presetKey,
      title: ch.title,
      description: ch.description,
      metric,
      target,
      manualBoost: ch.manualBoost,
      autoProgress,
      current,
      percentage,
      remaining,
      daysLeft,
      dailyPaceNeeded,
      badgeIcon: (ch.badgeIcon as ChallengeBadgeIcon) || "trophy",
      accentColor: (ch.accentColor as ChallengeAccentColor) || "indigo",
      status: effectiveStatus,
      isCompleted,
      isExpired,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      completedAt: completedAt ? completedAt.toISOString() : null,
    });
  }

  const completedCount = challenges.filter((c) => c.status === "completed").length;
  const activeCount = challenges.filter((c) => c.status === "active").length;

  const badges: ChallengeBadge[] = [
    {
      id: "badge-first-quest",
      title: "First Quest Complete",
      description: "Finish your first reading challenge.",
      icon: "trophy",
      unlocked: completedCount >= 1,
      progressText: `${Math.min(1, completedCount)} / 1 completed`,
      accentColor: "amber",
    },
    {
      id: "badge-streak-7",
      title: "7-Day Reading Flame",
      description: "Maintain a 7-day reading streak.",
      icon: "flame",
      unlocked: longestStreak >= 7,
      progressText: `${Math.min(7, longestStreak)} / 7 day streak`,
      accentColor: "rose",
    },
    {
      id: "badge-pages-100",
      title: "Century Page Sprinter",
      description: "Read 100 or more pages across your books.",
      icon: "zap",
      unlocked: totalPagesRead >= 100,
      progressText: `${Math.min(100, totalPagesRead)} / 100 pages`,
      accentColor: "indigo",
    },
    {
      id: "badge-books-3",
      title: "Dedicated Bookworm",
      description: "Complete 3 full eBooks in your library.",
      icon: "book",
      unlocked: totalBooksCompleted >= 3,
      progressText: `${Math.min(3, totalBooksCompleted)} / 3 books`,
      accentColor: "violet",
    },
    {
      id: "badge-flashcards-25",
      title: "Memory Architect",
      description: "Review 25 spaced-repetition flashcards.",
      icon: "star",
      unlocked: totalFlashcardsReviewed >= 25,
      progressText: `${Math.min(25, totalFlashcardsReviewed)} / 25 reviews`,
      accentColor: "emerald",
    },
    {
      id: "badge-champion-3",
      title: "Challenge Champion",
      description: "Conquer 3 separate reading challenges.",
      icon: "target",
      unlocked: completedCount >= 3,
      progressText: `${Math.min(3, completedCount)} / 3 conquered`,
      accentColor: "amber",
    },
  ];

  const earnedBadgesCount = badges.filter((b) => b.unlocked).length;

  return {
    challenges,
    presets: CHALLENGE_PRESETS,
    badges,
    summary: {
      activeCount,
      completedCount,
      currentStreak,
      longestStreak,
      totalBooksCompleted,
      totalPagesRead,
      totalFlashcardsReviewed,
      earnedBadgesCount,
      totalBadgesCount: badges.length,
    },
    schemaPending,
  };
}

/**
 * Create a new Reading Challenge from a preset or custom config.
 */
export async function createReadingChallenge(
  userId: string,
  input: {
    presetKey?: string;
    title: string;
    description?: string;
    metric: ChallengeMetric;
    target: number;
    durationDays?: number;
    endDate?: string;
    badgeIcon?: ChallengeBadgeIcon;
    accentColor?: ChallengeAccentColor;
  }
) {
  const preset = input.presetKey
    ? CHALLENGE_PRESETS.find((p) => p.presetKey === input.presetKey)
    : undefined;

  const startDate = new Date();
  let endDate: Date;

  if (input.endDate) {
    const parsedEnd = new Date(input.endDate);
    endDate =
      !Number.isNaN(parsedEnd.getTime()) && parsedEnd > startDate
        ? parsedEnd
        : new Date(startDate.getTime() + (preset?.durationDays || 14) * 86400000);
  } else {
    const days = input.durationDays || preset?.durationDays || 14;
    endDate = new Date(startDate.getTime() + days * 86400000);
  }

  return prisma.readingChallenge.create({
    data: {
      userId,
      presetKey: input.presetKey || null,
      title: preset?.title || input.title,
      description: input.description ?? preset?.description ?? null,
      metric: preset?.metric || input.metric,
      target: input.target || preset?.target || 10,
      badgeIcon: input.badgeIcon || preset?.badgeIcon || "trophy",
      accentColor: input.accentColor || preset?.accentColor || "indigo",
      startDate,
      endDate,
    },
  });
}

/**
 * Update a user's Reading Challenge (title, target, manual progress boost, or status).
 */
export async function updateReadingChallenge(
  userId: string,
  challengeId: string,
  input: {
    title?: string;
    description?: string | null;
    target?: number;
    manualBoostDelta?: number;
    status?: "active" | "completed" | "archived";
    endDate?: string;
  }
) {
  const existing = await prisma.readingChallenge.findFirst({
    where: { id: challengeId, userId },
  });
  if (!existing) throw new Error("Challenge not found");

  const nextBoost =
    input.manualBoostDelta !== undefined
      ? Math.max(0, (existing.manualBoost || 0) + input.manualBoostDelta)
      : existing.manualBoost;

  let nextEndDate = existing.endDate;
  if (input.endDate) {
    const d = new Date(input.endDate);
    if (!Number.isNaN(d.getTime())) nextEndDate = d;
  }

  const nextStatus = input.status ?? existing.status;
  const nextCompletedAt =
    nextStatus === "completed"
      ? existing.completedAt || new Date()
      : nextStatus === "active"
      ? null
      : existing.completedAt;

  return prisma.readingChallenge.update({
    where: { id: challengeId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.target !== undefined ? { target: input.target } : {}),
      manualBoost: nextBoost,
      status: nextStatus,
      completedAt: nextCompletedAt,
      endDate: nextEndDate,
    },
  });
}

/**
 * Delete a user-owned Reading Challenge.
 */
export async function deleteReadingChallenge(userId: string, challengeId: string) {
  const existing = await prisma.readingChallenge.findFirst({
    where: { id: challengeId, userId },
  });
  if (!existing) throw new Error("Challenge not found");

  await prisma.readingChallenge.delete({ where: { id: challengeId } });
  return { deleted: true, id: challengeId };
}
