import { z } from "zod";

export const bookCreateSchema = z.object({
  title: z.string().min(1, "Title is required").max(300),
  description: z.string().optional(),
  author: z.string().optional(),
  category: z.string().optional(),
  language: z.string().optional(),
  driveFileId: z.string().optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  published: z.boolean().optional(),
});

export const bookUpdateSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  description: z.string().optional(),
  author: z.string().optional(),
  category: z.string().optional(),
  language: z.string().optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  published: z.boolean().optional(),
});

export const aiChatSchema = z.object({
  bookId: z.string().optional(),
  page: z.number().optional(),
  selectedText: z.string().optional(),
  message: z.string().optional(),
  prompt: z.string().optional(),
  bookTitle: z.string().optional(),
  author: z.string().optional(),
  model: z.string().optional(),
  fastMode: z.boolean().optional(),
  chatHistory: z.array(z.any()).optional(),
});

export const quizSubmitSchema = z.object({
  quizId: z.string().min(1),
  answers: z.array(
    z.object({
      questionId: z.string().min(1),
      userAnswer: z.string(),
    })
  ),
});

export const flashcardReviewSchema = z.object({
  cardId: z.string().min(1),
  rating: z.number().min(1).max(4),
});

export const flashcardCreateSchema = z.object({
  bookId: z.string().min(1, "Book is required"),
  question: z.string().trim().min(1, "Question is required").max(1000),
  answer: z.string().trim().min(1, "Answer is required").max(2500),
  chapter: z.string().trim().max(150).optional(),
  page: z.number().int().min(1).max(10000).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  imageUrl: z.string().trim().url().max(2000).optional().or(z.literal("")),
  phonetic: z.string().trim().max(120).optional(),
  audioUrl: z.string().trim().url().max(2000).optional().or(z.literal("")),
  partOfSpeech: z.string().trim().max(60).optional(),
  example: z.string().trim().max(600).optional(),
  synonyms: z.string().trim().max(400).optional(),
  antonyms: z.string().trim().max(400).optional(),
});

export const flashcardUpdateSchema = z.object({
  question: z.string().trim().min(1, "Question is required").max(1000).optional(),
  answer: z.string().trim().min(1, "Answer is required").max(2500).optional(),
  chapter: z.string().trim().max(150).nullable().optional(),
  page: z.number().int().min(1).max(10000).nullable().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  imageUrl: z.string().trim().url().max(2000).nullable().optional().or(z.literal("")),
  phonetic: z.string().trim().max(120).nullable().optional(),
  audioUrl: z.string().trim().url().max(2000).nullable().optional().or(z.literal("")),
  partOfSpeech: z.string().trim().max(60).nullable().optional(),
  example: z.string().trim().max(600).nullable().optional(),
  synonyms: z.string().trim().max(400).nullable().optional(),
  antonyms: z.string().trim().max(400).nullable().optional(),
});

export const goalSchema = z.object({
  type: z.enum([
    "daily_minutes",
    "daily_pages",
    "weekly_pages",
    "monthly_books",
    "yearly_books",
  ]),
  target: z.number().min(1),
  period: z.string().optional(),
});

export const challengeCreateSchema = z.object({
  presetKey: z.string().max(80).optional(),
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120),
  description: z.string().trim().max(400).optional(),
  metric: z.enum(["books", "pages", "minutes", "streak", "flashcards"]),
  target: z.number().int().min(1).max(100000),
  durationDays: z.number().int().min(1).max(365).optional(),
  endDate: z.string().optional(),
  badgeIcon: z.enum(["trophy", "flame", "book", "zap", "target", "star"]).optional(),
  accentColor: z.enum(["indigo", "violet", "amber", "emerald", "rose"]).optional(),
});

export const challengeUpdateSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).nullable().optional(),
  target: z.number().int().min(1).max(100000).optional(),
  manualBoostDelta: z.number().int().min(-10000).max(10000).optional(),
  status: z.enum(["active", "completed", "archived"]).optional(),
  endDate: z.string().optional(),
});
