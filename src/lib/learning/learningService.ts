import { prisma } from "@/lib/db";
import { aiProvider } from "@/lib/ai/aiService";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";

export interface SubmitAnswerInput {
  questionId: string;
  userAnswer: string;
}

/**
 * Generate a structured Quiz for a book page/topic using AI.
 */
export async function generateBookQuiz(
  userId: string,
  bookId: string,
  page?: number,
  title?: string
) {
  const book = await prisma.book.findFirst({
    where: { OR: [{ driveFileId: bookId }, { id: bookId }] },
  });

  if (!book) throw new Error("Book not found");

  const chunks = await retrieveRelevantChunks(
    book.title,
    title || (page ? `Page ${page}` : "core concepts"),
    6
  ).catch(() => []);

  const pageChunks = page ? chunks.filter((c) => c.page === page) : [];
  let contextText = (pageChunks.length > 0 ? pageChunks : chunks).map((c) => c.content).join("\n\n");

  if (!contextText.trim() && page) {
    const pageHighlights = await prisma.highlight.findMany({
      where: { bookId: book.id, page },
      take: 6,
    }).catch(() => []);

    if (pageHighlights.length > 0) {
      contextText = pageHighlights.map((h) => h.selectedText).join("\n\n");
    }
  }

  if (!contextText.trim()) {
    contextText = chunks.map((c) => c.content).join("\n\n") || `Book Title: "${book.title}".`;
  }

  const generatedQuestions = await aiProvider.generateQuiz(contextText, 5);

  const quizTitle = title || (page ? `Page ${page} Knowledge Check` : `"${book.title}" Quiz`);

  const questionsData = generatedQuestions.map((q, idx) => ({
    type: "multiple_choice",
    question: q.question,
    options: JSON.stringify(q.options),
    correctAnswer: q.answer,
    explanation: q.explanation || "Correct answer based on book content.",
    page: page || chunks[idx]?.page || 1,
  }));

  const quiz = await prisma.quiz.create({
    data: {
      userId,
      bookId: book.id,
      title: quizTitle,
      page: page || null,
      questions: {
        create: questionsData,
      },
    },
    include: {
      questions: true,
    },
  });

  return quiz;
}

/**
 * Submit a quiz attempt and calculate score.
 */
export async function submitQuizAttempt(
  userId: string,
  quizId: string,
  answers: SubmitAnswerInput[]
) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId },
    include: { questions: true },
  });

  if (!quiz) throw new Error("Quiz not found");

  let correctCount = 0;
  const answerRecords: Array<{ questionId: string; userAnswer: string; isCorrect: boolean }> = [];

  for (const q of quiz.questions) {
    const submitted = answers.find((a) => a.questionId === q.id);
    const userAnswer = submitted?.userAnswer || "";

    const isCorrect =
      userAnswer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase() ||
      q.type === "short_answer";

    if (isCorrect) correctCount++;

    answerRecords.push({
      questionId: q.id,
      userAnswer,
      isCorrect,
    });
  }

  const scorePct = Math.round((correctCount / quiz.questions.length) * 100);

  const attempt = await prisma.quizAttempt.create({
    data: {
      quizId,
      userId,
      score: scorePct,
      total: quiz.questions.length,
      answers: {
        create: answerRecords,
      },
    },
    include: {
      answers: true,
    },
  });

  return attempt;
}

/**
 * Resolve a Book record by either its DB `id` or `driveFileId`.
 */
export async function resolveBookByIdOrDriveId(bookId: string) {
  return prisma.book.findFirst({
    where: { OR: [{ driveFileId: bookId }, { id: bookId }] },
  });
}

function computeSM2NextInterval(
  card: { interval: number; repetition: number; easeFactor: number },
  rating: 1 | 2 | 3 | 4
) {
  let interval = card.interval;
  let repetition = card.repetition;
  let easeFactor = card.easeFactor;

  if (rating < 3) {
    repetition = 0;
    interval = rating === 2 ? Math.max(1, Math.min(2, Math.round(card.interval * 0.5) || 1)) : 1;
  } else {
    if (repetition === 0) {
      interval = 1;
    } else if (repetition === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    if (rating === 4) {
      interval = Math.max(4, Math.round(interval * 1.3));
    }
    repetition += 1;
  }

  const q = rating + 1;
  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  return { interval, repetition, easeFactor };
}

/**
 * Preview next SM-2 intervals (in days) for each rating button 1..4.
 */
export function previewSM2Intervals(card: {
  interval: number;
  repetition: number;
  easeFactor: number;
}): Record<1 | 2 | 3 | 4, number> {
  return {
    1: computeSM2NextInterval(card, 1).interval,
    2: computeSM2NextInterval(card, 2).interval,
    3: computeSM2NextInterval(card, 3).interval,
    4: computeSM2NextInterval(card, 4).interval,
  };
}

/**
 * Generate Flashcards from book content using AI.
 */
export async function generateFlashcardsFromBook(
  userId: string,
  bookId: string,
  page?: number
) {
  const book = await resolveBookByIdOrDriveId(bookId);

  if (!book) throw new Error("Book not found");

  const chunks = await retrieveRelevantChunks(
    book.title,
    page ? `Page ${page} key concepts` : "summary",
    5
  ).catch(() => []);

  const contextText = chunks.map((c) => c.content).join("\n\n") || `Book Title: "${book.title}"`;
  const generated = await aiProvider.generateQuiz(contextText, 5).catch(() => []);

  const cardsToCreate = generated.length > 0
    ? generated.map((g) => ({
        userId,
        bookId: book.id,
        page: page || 1,
        question: g.question,
        answer: g.explanation || g.answer,
        difficulty: "medium",
      }))
    : [
        {
          userId,
          bookId: book.id,
          page: page || 1,
          question: `What is the key takeaway on Page ${page || 1}?`,
          answer: `Page ${page || 1} covers foundational principles for "${book.title}".`,
          difficulty: "medium",
        },
      ];

  const createdCards = [];
  for (const cardData of cardsToCreate) {
    const card = await prisma.flashcard.create({ data: cardData });
    createdCards.push(card);
  }

  return createdCards;
}

/**
 * Generate Flashcards from user's saved Highlights & Notes for a book.
 * Falls back gracefully to deterministic cards or RAG generation when AI is offline.
 */
export async function generateFlashcardsFromHighlights(
  userId: string,
  bookId: string
) {
  const book = await resolveBookByIdOrDriveId(bookId);
  if (!book) throw new Error("Book not found");

  const [highlights, notes] = await Promise.all([
    prisma.highlight.findMany({
      where: { userId, bookId: book.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.note.findMany({
      where: { userId, bookId: book.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  if (highlights.length === 0 && notes.length === 0) {
    return generateFlashcardsFromBook(userId, book.id);
  }

  const contextLines = [
    ...highlights.map((h) => `[Highlight p.${h.page}] ${h.selectedText}`),
    ...notes.map((n) => `[Note p.${n.page}] ${n.content}`),
  ];
  const targetCount = Math.min(6, Math.max(2, contextLines.length));
  const generated = await aiProvider
    .generateQuiz(contextLines.join("\n\n"), targetCount)
    .catch(() => []);

  const cardsToCreate =
    generated.length > 0
      ? generated.map((g, idx) => ({
          userId,
          bookId: book.id,
          page: highlights[idx]?.page || notes[idx]?.page || 1,
          question: g.question,
          answer: g.explanation || g.answer,
          difficulty: "medium",
        }))
      : [
          ...highlights.slice(0, 4).map((h) => ({
            userId,
            bookId: book.id,
            page: h.page,
            question: `What key idea did you highlight on Page ${h.page} of "${book.title}"?`,
            answer: h.selectedText,
            difficulty: "medium",
          })),
          ...notes.slice(0, 2).map((n) => ({
            userId,
            bookId: book.id,
            page: n.page,
            question: `Recall your study note from Page ${n.page} of "${book.title}"`,
            answer: n.content,
            difficulty: "medium",
          })),
        ];

  const createdCards = [];
  for (const cardData of cardsToCreate) {
    const card = await prisma.flashcard.create({ data: cardData });
    createdCards.push(card);
  }

  return createdCards;
}

/**
 * SM-2 Spaced Repetition Review Engine.
 * Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
 */
export async function reviewFlashcard(
  userId: string,
  cardId: string,
  rating: 1 | 2 | 3 | 4
) {
  const card = await prisma.flashcard.findFirst({
    where: { id: cardId, userId },
  });

  if (!card) throw new Error("Flashcard not found");

  const { interval, repetition, easeFactor } = computeSM2NextInterval(card, rating);
  const dueDate = new Date(Date.now() + interval * 24 * 60 * 60 * 1000);

  const updated = await prisma.flashcard.update({
    where: { id: cardId },
    data: {
      interval,
      repetition,
      easeFactor,
      dueDate,
      lastReviewedAt: new Date(),
    },
  });

  return updated;
}

export type FlashcardStatusFilter = "all" | "due" | "learning" | "mastered";

/**
 * Get full Flashcards Studio dataset with deck grouping, status filters, and stats.
 */
export async function getFlashcardsStudioData(
  userId: string,
  options?: {
    bookId?: string;
    status?: FlashcardStatusFilter;
    search?: string;
  }
) {
  const allCards = await prisma.flashcard.findMany({
    where: { userId },
    include: {
      book: {
        select: {
          id: true,
          driveFileId: true,
          title: true,
          coverUrl: true,
        },
      },
    },
    orderBy: { dueDate: "asc" },
  });

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const enrichedAll = allCards.map((card) => {
    const isDue = card.dueDate <= now;
    const isMastered = !isDue && card.repetition >= 3 && card.interval >= 6;
    const cardStatus: "due" | "mastered" | "learning" = isDue
      ? "due"
      : isMastered
      ? "mastered"
      : "learning";

    return {
      ...card,
      cardStatus,
      isDue,
      isMastered,
      nextIntervals: previewSM2Intervals(card),
      bookRouteId: card.book.driveFileId || card.book.id,
    };
  });

  // Group into per-book decks across all cards
  const deckMap = new Map<
    string,
    {
      bookId: string;
      bookRouteId: string;
      title: string;
      coverUrl: string | null;
      total: number;
      due: number;
      mastered: number;
    }
  >();

  for (const card of enrichedAll) {
    const existing = deckMap.get(card.bookId);
    if (existing) {
      existing.total += 1;
      if (card.isDue) existing.due += 1;
      if (card.isMastered) existing.mastered += 1;
    } else {
      deckMap.set(card.bookId, {
        bookId: card.bookId,
        bookRouteId: card.bookRouteId,
        title: card.book.title,
        coverUrl: card.book.coverUrl,
        total: 1,
        due: card.isDue ? 1 : 0,
        mastered: card.isMastered ? 1 : 0,
      });
    }
  }

  const decks = Array.from(deckMap.values()).sort((a, b) => b.due - a.due || b.total - a.total);

  const totalCards = enrichedAll.length;
  const dueCount = enrichedAll.filter((c) => c.isDue).length;
  const masteredCount = enrichedAll.filter((c) => c.isMastered).length;
  const learningCount = totalCards - dueCount - masteredCount;
  const reviewedToday = enrichedAll.filter(
    (c) => c.lastReviewedAt && c.lastReviewedAt >= startOfToday
  ).length;
  const reviewedCards = enrichedAll.filter((c) => c.lastReviewedAt !== null);
  const retentionRate =
    reviewedCards.length > 0
      ? Math.round(
          (reviewedCards.filter((c) => c.repetition > 0).length / reviewedCards.length) * 100
        )
      : 0;

  let filtered = enrichedAll;

  if (options?.bookId && options.bookId !== "all") {
    const target = options.bookId;
    filtered = filtered.filter(
      (c) => c.bookId === target || c.book.driveFileId === target
    );
  }

  if (options?.status && options.status !== "all") {
    filtered = filtered.filter((c) => c.cardStatus === options.status);
  }

  if (options?.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.question.toLowerCase().includes(q) ||
        c.answer.toLowerCase().includes(q) ||
        (c.chapter && c.chapter.toLowerCase().includes(q)) ||
        c.book.title.toLowerCase().includes(q)
    );
  }

  return {
    flashcards: filtered,
    stats: {
      totalCards,
      dueCount,
      masteredCount,
      learningCount,
      reviewedToday,
      retentionRate,
    },
    decks,
  };
}

/**
 * Create a manual flashcard tied to a book.
 */
export async function createFlashcard(
  userId: string,
  data: {
    bookId: string;
    question: string;
    answer: string;
    chapter?: string;
    page?: number;
    difficulty?: "easy" | "medium" | "hard";
  }
) {
  const book = await resolveBookByIdOrDriveId(data.bookId);
  if (!book) throw new Error("Book not found");

  return prisma.flashcard.create({
    data: {
      userId,
      bookId: book.id,
      question: data.question,
      answer: data.answer,
      chapter: data.chapter || null,
      page: data.page || null,
      difficulty: data.difficulty || "medium",
    },
    include: {
      book: {
        select: { id: true, driveFileId: true, title: true, coverUrl: true },
      },
    },
  });
}

/**
 * Update an existing user-owned flashcard.
 */
export async function updateFlashcard(
  userId: string,
  cardId: string,
  data: {
    question?: string;
    answer?: string;
    chapter?: string | null;
    page?: number | null;
    difficulty?: "easy" | "medium" | "hard";
  }
) {
  const existing = await prisma.flashcard.findFirst({
    where: { id: cardId, userId },
  });
  if (!existing) throw new Error("Flashcard not found");

  return prisma.flashcard.update({
    where: { id: cardId },
    data: {
      ...(data.question !== undefined ? { question: data.question } : {}),
      ...(data.answer !== undefined ? { answer: data.answer } : {}),
      ...(data.chapter !== undefined ? { chapter: data.chapter } : {}),
      ...(data.page !== undefined ? { page: data.page } : {}),
      ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
    },
    include: {
      book: {
        select: { id: true, driveFileId: true, title: true, coverUrl: true },
      },
    },
  });
}

/**
 * Delete a user-owned flashcard.
 */
export async function deleteFlashcard(userId: string, cardId: string) {
  const existing = await prisma.flashcard.findFirst({
    where: { id: cardId, userId },
  });
  if (!existing) throw new Error("Flashcard not found");

  await prisma.flashcard.delete({ where: { id: cardId } });
  return { deleted: true, id: cardId };
}

/**
 * Aggregate Learning Dashboard Analytics.
 */
export async function getLearningDashboardData(userId: string, bookId?: string) {
  let dbBookId: string | undefined;
  if (bookId) {
    const b = await prisma.book.findFirst({
      where: { OR: [{ driveFileId: bookId }, { id: bookId }] },
    });
    if (b) dbBookId = b.id;
  }

  const whereClause: any = { userId };
  if (dbBookId) whereClause.bookId = dbBookId;

  // Quiz Attempts & Average Score
  const attempts = await prisma.quizAttempt.findMany({
    where: { userId },
    select: { score: true, total: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const avgQuizScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
      : 0;

  // Flashcards Due & Reviewed
  const now = new Date();
  const dueFlashcards = await prisma.flashcard.findMany({
    where: {
      ...whereClause,
      dueDate: { lte: now },
    },
    take: 20,
  });

  const totalReviewed = await prisma.flashcard.count({
    where: {
      ...whereClause,
      lastReviewedAt: { not: null },
    },
  });

  const totalCards = await prisma.flashcard.count({
    where: whereClause,
  });

  return {
    avgQuizScore,
    totalAttempts: attempts.length,
    recentAttempts: attempts,
    dueCount: dueFlashcards.length,
    dueFlashcards,
    totalReviewed,
    totalCards,
  };
}
