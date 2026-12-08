"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { BookMeta } from "@/lib/types";
import { Button, Spinner } from "./ui";
import { useToast } from "./ui/Toast";
import AuthPromptModal from "./AuthPromptModal";
import BookThumbnailImg from "./BookThumbnailImg";
import {
  BookOpenIcon,
  CheckIcon,
  EditIcon,
  LayersIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  SparklesIcon,
  StarIcon,
  TrashIcon,
  XIcon,
  ZapIcon,
} from "./ui/icons";

type CardStatus = "due" | "learning" | "mastered";
type Difficulty = "easy" | "medium" | "hard";

interface FlashcardItem {
  id: string;
  bookId: string;
  bookRouteId: string;
  chapter: string | null;
  page: number | null;
  question: string;
  answer: string;
  difficulty: Difficulty;
  dueDate: string;
  interval: number;
  repetition: number;
  easeFactor: number;
  lastReviewedAt: string | null;
  cardStatus: CardStatus;
  isDue: boolean;
  isMastered: boolean;
  nextIntervals?: Record<1 | 2 | 3 | 4, number>;
  book: {
    id: string;
    driveFileId: string | null;
    title: string;
    coverUrl: string | null;
  };
}

interface DeckSummary {
  bookId: string;
  bookRouteId: string;
  title: string;
  coverUrl: string | null;
  total: number;
  due: number;
  mastered: number;
}

interface StudioStats {
  totalCards: number;
  dueCount: number;
  masteredCount: number;
  learningCount: number;
  reviewedToday: number;
  retentionRate: number;
}

const STATUS_TABS: Array<{ id: "all" | CardStatus; label: string }> = [
  { id: "all", label: "All Cards" },
  { id: "due", label: "Due Now" },
  { id: "learning", label: "Learning" },
  { id: "mastered", label: "Mastered" },
];

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  easy: "bg-emerald-500/14 text-emerald-700 ring-emerald-500/25 dark:bg-emerald-400/18 dark:text-emerald-300",
  medium: "bg-indigo-500/14 text-[#4F46E5] ring-indigo-500/25 dark:bg-indigo-400/18 dark:text-[#c3c0ff]",
  hard: "bg-rose-500/14 text-rose-700 ring-rose-500/25 dark:bg-rose-400/18 dark:text-rose-300",
};

const STATUS_STYLES: Record<CardStatus, string> = {
  due: "bg-amber-400/20 text-amber-800 ring-amber-400/35 dark:bg-amber-400/18 dark:text-amber-300",
  learning: "bg-indigo-500/14 text-[#4F46E5] ring-indigo-500/25 dark:bg-indigo-400/18 dark:text-[#c3c0ff]",
  mastered: "bg-emerald-500/14 text-emerald-700 ring-emerald-500/25 dark:bg-emerald-400/18 dark:text-emerald-300",
};

function formatIntervalLabel(days: number): string {
  if (days <= 1) return "1d";
  if (days >= 30) {
    const months = Math.round(days / 30);
    return `${months}mo`;
  }
  return `${days}d`;
}

export default function FlashcardsStudio() {
  const { status: authStatus } = useSession();
  const isAuthenticated = authStatus === "authenticated";
  const searchParams = useSearchParams();
  const initialBookParam = searchParams.get("bookId") || "all";
  const { showToast } = useToast();

  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [stats, setStats] = useState<StudioStats>({
    totalCards: 0,
    dueCount: 0,
    masteredCount: 0,
    learningCount: 0,
    reviewedToday: 0,
    retentionRate: 0,
  });
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedBookId, setSelectedBookId] = useState<string>(initialBookParam);
  const [statusFilter, setStatusFilter] = useState<"all" | CardStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Study Session state
  const [studyQueue, setStudyQueue] = useState<FlashcardItem[]>([]);
  const [studyIndex, setStudyIndex] = useState(0);
  const [isStudyOpen, setIsStudyOpen] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionGoodCount, setSessionGoodCount] = useState(0);
  const [sessionComplete, setSessionComplete] = useState(false);

  // Create / Edit Card Modal
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<FlashcardItem | null>(null);
  const [formBookId, setFormBookId] = useState("");
  const [formQuestion, setFormQuestion] = useState("");
  const [formAnswer, setFormAnswer] = useState("");
  const [formChapter, setFormChapter] = useState("");
  const [formPage, setFormPage] = useState("");
  const [formDifficulty, setFormDifficulty] = useState<Difficulty>("medium");
  const [savingCard, setSavingCard] = useState(false);

  // AI Generate Modal
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [genBookId, setGenBookId] = useState("");
  const [genSource, setGenSource] = useState<"book" | "highlights">("book");
  const [genPage, setGenPage] = useState("");
  const [generating, setGenerating] = useState(false);

  const fetchStudioData = useCallback(async () => {
    try {
      const [fcRes, booksRes] = await Promise.all([
        fetch("/api/learning/flashcards"),
        fetch("/api/books"),
      ]);

      if (fcRes.ok) {
        const fcData = await fcRes.json();
        setCards(Array.isArray(fcData.flashcards) ? fcData.flashcards : []);
        setDecks(Array.isArray(fcData.decks) ? fcData.decks : []);
        if (fcData.stats) setStats(fcData.stats);
      }

      if (booksRes.ok) {
        const bData = await booksRes.json();
        const bookList: BookMeta[] = Array.isArray(bData.books) ? bData.books : [];
        setBooks(bookList);
        if (bookList.length > 0) {
          const defaultId =
            initialBookParam !== "all" ? initialBookParam : bookList[0].id;
          setFormBookId((prev) => prev || defaultId);
          setGenBookId((prev) => prev || defaultId);
        }
      }
    } catch {
      // ignore network fetch failure
    } finally {
      setLoading(false);
    }
  }, [initialBookParam]);

  useEffect(() => {
    if (authStatus === "loading") return;
    if (!isAuthenticated) {
      const timer = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(timer);
    }
    let active = true;
    const load = async () => {
      if (!active) return;
      await fetchStudioData();
    };
    load();
    return () => {
      active = false;
    };
  }, [authStatus, isAuthenticated, fetchStudioData]);

  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      if (
        selectedBookId !== "all" &&
        card.bookId !== selectedBookId &&
        card.bookRouteId !== selectedBookId &&
        card.book.driveFileId !== selectedBookId
      ) {
        return false;
      }
      if (statusFilter !== "all" && card.cardStatus !== statusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          card.question.toLowerCase().includes(q) ||
          card.answer.toLowerCase().includes(q) ||
          (card.chapter && card.chapter.toLowerCase().includes(q)) ||
          card.book.title.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [cards, selectedBookId, statusFilter, searchQuery]);

  const startStudySession = useCallback(
    (customQueue?: FlashcardItem[]) => {
      const base =
        customQueue ||
        (filteredCards.some((c) => c.isDue)
          ? filteredCards.filter((c) => c.isDue)
          : filteredCards);

      if (base.length === 0) {
        showToast("Create or AI-generate flashcards first to begin studying!", "info");
        return;
      }
      setStudyQueue(base);
      setStudyIndex(0);
      setIsFlipped(false);
      setSessionReviewed(0);
      setSessionGoodCount(0);
      setSessionComplete(false);
      setIsStudyOpen(true);
    },
    [filteredCards, showToast]
  );

  const currentStudyCard = studyQueue[studyIndex] || null;

  const handleRateStudyCard = useCallback(
    async (rating: 1 | 2 | 3 | 4) => {
      if (!currentStudyCard || submittingReview) return;
      setSubmittingReview(true);
      try {
        const res = await fetch("/api/learning/flashcards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "review",
            cardId: currentStudyCard.id,
            rating,
          }),
        });

        if (res.ok) {
          setSessionReviewed((c) => c + 1);
          if (rating >= 3) setSessionGoodCount((c) => c + 1);

          if (studyIndex + 1 < studyQueue.length) {
            setStudyIndex((i) => i + 1);
            setIsFlipped(false);
          } else {
            setSessionComplete(true);
          }
          fetchStudioData();
        } else {
          showToast("Failed to save review", "error");
        }
      } catch {
        showToast("Error submitting review", "error");
      } finally {
        setSubmittingReview(false);
      }
    },
    [currentStudyCard, submittingReview, studyIndex, studyQueue.length, fetchStudioData, showToast]
  );

  // Keyboard shortcuts during 3D study session
  useEffect(() => {
    if (!isStudyOpen || sessionComplete) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "Escape") {
        setIsStudyOpen(false);
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setIsFlipped((v) => !v);
      } else if (isFlipped && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        handleRateStudyCard(Number(e.key) as 1 | 2 | 3 | 4);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isStudyOpen, isFlipped, sessionComplete, handleRateStudyCard]);

  const openCreateModal = () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setEditingCard(null);
    setFormBookId(
      selectedBookId !== "all"
        ? selectedBookId
        : books[0]?.id || ""
    );
    setFormQuestion("");
    setFormAnswer("");
    setFormChapter("");
    setFormPage("");
    setFormDifficulty("medium");
    setIsEditorOpen(true);
  };

  const openEditModal = (card: FlashcardItem) => {
    setEditingCard(card);
    setFormBookId(card.bookId);
    setFormQuestion(card.question);
    setFormAnswer(card.answer);
    setFormChapter(card.chapter || "");
    setFormPage(card.page ? String(card.page) : "");
    setFormDifficulty(card.difficulty || "medium");
    setIsEditorOpen(true);
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formQuestion.trim() || !formAnswer.trim()) {
      showToast("Please enter both question and answer.", "error");
      return;
    }
    if (!editingCard && !formBookId) {
      showToast("Please select a book for this flashcard.", "error");
      return;
    }

    setSavingCard(true);
    try {
      const pageNum = formPage.trim() ? Number(formPage.trim()) : undefined;
      if (editingCard) {
        const res = await fetch(`/api/learning/flashcards/${editingCard.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: formQuestion.trim(),
            answer: formAnswer.trim(),
            chapter: formChapter.trim() || null,
            page: pageNum ?? null,
            difficulty: formDifficulty,
          }),
        });
        if (!res.ok) throw new Error("Failed to update flashcard");
        showToast("Flashcard updated!", "success");
      } else {
        const res = await fetch("/api/learning/flashcards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            bookId: formBookId,
            question: formQuestion.trim(),
            answer: formAnswer.trim(),
            chapter: formChapter.trim() || undefined,
            page: pageNum,
            difficulty: formDifficulty,
          }),
        });
        if (!res.ok) throw new Error("Failed to create flashcard");
        showToast("Flashcard created!", "success");
      }
      setIsEditorOpen(false);
      await fetchStudioData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save flashcard", "error");
    } finally {
      setSavingCard(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    try {
      const res = await fetch(`/api/learning/flashcards/${cardId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCards((prev) => prev.filter((c) => c.id !== cardId));
        showToast("Flashcard deleted", "info");
        fetchStudioData();
      } else {
        showToast("Could not delete flashcard", "error");
      }
    } catch {
      showToast("Error deleting flashcard", "error");
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genBookId) {
      showToast("Please pick a book first.", "error");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/learning/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: genSource === "highlights" ? "generate_highlights" : "generate",
          bookId: genBookId,
          page: genPage.trim() ? Number(genPage.trim()) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");

      const createdCount = Array.isArray(data.flashcards) ? data.flashcards.length : 0;
      showToast(`Generated ${createdCount} flashcards!`, "success");
      setIsGenerateOpen(false);
      await fetchStudioData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate flashcards", "error");
    } finally {
      setGenerating(false);
    }
  };

  if (authStatus !== "loading" && !isAuthenticated) {
    return (
      <div className="space-y-6 pb-10">
        {showAuthModal && <AuthPromptModal onClose={() => setShowAuthModal(false)} />}

        <section className="glass-hero relative overflow-hidden rounded-[2rem] p-6 sm:p-9 text-white">
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#c3c0ff]/20 blur-3xl" />
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/16 px-3 py-1 font-label text-xs font-semibold backdrop-blur-md">
              <LayersIcon size={13} className="text-[#F59E0B]" />
              <span>SM-2 Spaced Repetition</span>
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Flashcards Studio
            </h1>
            <p className="text-sm sm:text-base text-[#e2dfff] leading-relaxed">
              Turn every eBook, highlight, and study note into interactive 3D flashcards powered by SM-2 spaced repetition and AI generation.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-label text-xs sm:text-sm font-semibold text-[#4F46E5] shadow-[0_8px_24px_-6px_rgba(15,0,105,0.28)] transition-all hover:bg-[#eef2ff] hover:-translate-y-0.5 active:scale-95"
              >
                <SparklesIcon size={15} />
                <span>Sign In to Open Studio</span>
              </button>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              title: "3D Flip Review Deck",
              desc: "Flip cards with Spacebar and rate Recall (1–4) to schedule reviews at optimal SM-2 intervals.",
              icon: LayersIcon,
              color: "bg-indigo-500/12 text-[#4F46E5] dark:text-[#c3c0ff]",
            },
            {
              title: "AI & Highlights Generator",
              desc: "Auto-generate flashcards from any book chapter or convert your saved highlights and notes instantly.",
              icon: SparklesIcon,
              color: "bg-amber-400/18 text-[#F59E0B]",
            },
            {
              title: "Per-Book Deck Mastery",
              desc: "Organize decks by book, track retention %, and jump straight back to the exact PDF page.",
              icon: BookOpenIcon,
              color: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="glass-card rounded-[2rem] p-5 space-y-2.5">
                <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${feat.color}`}>
                  <Icon size={18} />
                </div>
                <h2 className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                  {feat.title}
                </h2>
                <p className="text-xs text-[#464555] dark:text-slate-300 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 pb-10">
      {showAuthModal && <AuthPromptModal onClose={() => setShowAuthModal(false)} />}

      {/* Hero Banner */}
      <section className="glass-hero relative overflow-hidden rounded-[2rem] p-5 sm:p-8 text-white">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#c3c0ff]/20 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/16 px-3 py-1 font-label text-xs font-semibold backdrop-blur-md">
                <LayersIcon size={12} className="text-[#F59E0B]" />
                <span>Flashcards Studio</span>
              </span>
              <span className="rounded-full border border-amber-300/35 bg-amber-400/20 px-2.5 py-1 font-label text-xs font-semibold text-amber-100 backdrop-blur-md">
                {stats.dueCount} Due Now
              </span>
              <span className="rounded-full border border-white/18 bg-white/10 px-2.5 py-1 font-label text-xs font-medium text-[#e2dfff] backdrop-blur-md">
                {stats.reviewedToday} Reviewed Today • {stats.masteredCount} Mastered
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Remember Everything You Read
            </h1>
            <p className="text-sm text-[#e2dfff] leading-relaxed">
              Review due cards with adaptive SM-2 intervals, create custom Q&A notes, or generate study decks from any PDF or highlight.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => startStudySession()}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-label text-xs sm:text-sm font-semibold text-[#4F46E5] shadow-[0_8px_24px_-6px_rgba(15,0,105,0.28)] transition-all hover:bg-[#eef2ff] hover:-translate-y-0.5 active:scale-95"
            >
              <ZapIcon size={15} />
              <span>
                Start Review ({filteredCards.filter((c) => c.isDue).length || filteredCards.length})
              </span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-4 py-2.5 font-label text-xs sm:text-sm font-semibold text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] transition-all hover:bg-white/30 active:scale-95"
            >
              <PlusIcon size={15} />
              <span>Create Card</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!genBookId && books[0]?.id) setGenBookId(books[0].id);
                setIsGenerateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/22 bg-white/12 px-4 py-2.5 font-label text-xs sm:text-sm font-semibold text-[#f3eeff] backdrop-blur-md transition-all hover:bg-white/22 hover:text-white active:scale-95"
            >
              <SparklesIcon size={14} className="text-[#F59E0B]" />
              <span>AI Generate</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Summary Metrics */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          {
            label: "Total Cards",
            value: stats.totalCards,
            unit: `${decks.length} Decks`,
            sub: "Across your library",
            accent: "from-indigo-500 to-violet-600",
            iconBg: "bg-indigo-500/12 text-[#4F46E5] dark:text-[#c3c0ff] ring-indigo-500/20",
            icon: <LayersIcon size={18} />,
          },
          {
            label: "Due Today",
            value: stats.dueCount,
            unit: stats.dueCount === 0 ? "All Caught Up" : "Ready",
            sub: `${stats.reviewedToday} reviewed today`,
            accent: "from-amber-500 to-orange-600",
            iconBg: "bg-amber-400/15 text-[#F59E0B] ring-amber-400/25",
            icon: <ZapIcon size={18} />,
          },
          {
            label: "Mastered",
            value: stats.masteredCount,
            unit: "Cards",
            sub: `${stats.learningCount} still learning`,
            accent: "from-emerald-500 to-teal-600",
            iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20",
            icon: <CheckIcon size={18} />,
          },
          {
            label: "Retention Rate",
            value: `${stats.retentionRate}%`,
            unit: "SM-2 Score",
            sub: "Cards kept in memory",
            accent: "from-purple-500 to-pink-600",
            iconBg: "bg-purple-500/12 text-purple-600 dark:text-purple-300 ring-purple-500/20",
            icon: <StarIcon size={18} filled />,
          },
        ].map((m) => (
          <div
            key={m.label}
            className="glass-card glass-card-hover relative flex flex-col justify-between overflow-hidden rounded-[2rem] p-4 sm:p-5"
          >
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${m.accent} opacity-85`} />
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-label text-xs font-semibold text-[#464555] dark:text-slate-300">
                  {m.label}
                </span>
                <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                  <span className="text-xl sm:text-2xl font-extrabold text-[#1E1B4B] dark:text-white">
                    {m.value}
                  </span>
                  <span className="glass-subtle rounded-full px-2 py-0.5 font-label text-[10px] font-semibold text-[#464555] dark:text-slate-200">
                    {m.unit}
                  </span>
                </div>
              </div>
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 ${m.iconBg}`}>
                {m.icon}
              </div>
            </div>
            <div className="glass-divider mt-3 border-t pt-2.5 text-[11px] font-medium text-[#464555] dark:text-slate-300">
              {m.sub}
            </div>
          </div>
        ))}
      </section>

      {/* Decks by Book Selector */}
      {decks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-[#1E1B4B] dark:text-white">
              Decks by Book
            </h2>
            {selectedBookId !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedBookId("all")}
                className="font-label text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
              >
                Show All Books
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setSelectedBookId("all")}
              className={`glass-card glass-card-hover flex items-center gap-3 rounded-[1.5rem] p-3.5 text-left transition-all ${
                selectedBookId === "all"
                  ? "ring-2 ring-[#4F46E5] dark:ring-[#818cf8]"
                  : ""
              }`}
            >
              <div className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white shadow-sm">
                <LayersIcon size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                  All Library Decks
                </p>
                <p className="text-[11px] text-[#464555] dark:text-slate-300">
                  {stats.totalCards} cards • {stats.dueCount} due
                </p>
              </div>
            </button>

            {decks.map((deck) => {
              const isSelected =
                selectedBookId === deck.bookId || selectedBookId === deck.bookRouteId;
              const masteryPct =
                deck.total > 0 ? Math.round((deck.mastered / deck.total) * 100) : 0;

              return (
                <button
                  key={deck.bookId}
                  type="button"
                  onClick={() => setSelectedBookId(deck.bookId)}
                  className={`glass-card glass-card-hover flex items-center gap-3 rounded-[1.5rem] p-3.5 text-left transition-all ${
                    isSelected ? "ring-2 ring-[#4F46E5] dark:ring-[#818cf8]" : ""
                  }`}
                >
                  <BookThumbnailImg
                    bookId={deck.bookRouteId}
                    cover={deck.coverUrl}
                    title={deck.title}
                    className="h-12 w-10 shrink-0 rounded-xl shadow-sm"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="truncate text-xs font-bold text-[#1E1B4B] dark:text-white">
                        {deck.title}
                      </p>
                      {deck.due > 0 && (
                        <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 font-label text-[10px] font-bold text-amber-800 dark:text-amber-300">
                          {deck.due} due
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#464555] dark:text-slate-300">
                      {deck.total} cards • {masteryPct}% mastered
                    </p>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-indigo-500/12 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-emerald-500"
                        style={{ width: `${Math.max(4, masteryPct)}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Search Bar */}
      <section className="glass-card flex flex-col gap-3 rounded-[1.75rem] p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                    : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <SearchIcon
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777587]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search question, answer, book..."
            className="glass-input w-full rounded-full py-2 pl-9 pr-4 text-xs outline-none"
          />
        </div>
      </section>

      {/* Cards Browser Grid or Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="glass-card glass-shimmer h-48 rounded-[2rem] p-5"
              style={{ "--shimmer-delay": `${idx * 90}ms` } as React.CSSProperties}
            >
              <div className="flex justify-between">
                <div className="h-5 w-20 rounded-full bg-indigo-500/15" />
                <div className="h-5 w-14 rounded-full bg-indigo-500/10" />
              </div>
              <div className="mt-4 h-4 w-4/5 rounded-full bg-indigo-500/15" />
              <div className="mt-2 h-4 w-3/5 rounded-full bg-indigo-500/10" />
              <div className="mt-8 h-3 w-1/2 rounded-full bg-indigo-500/10" />
            </div>
          ))}
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="glass-card rounded-[2rem] p-10 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/12 text-[#4F46E5] dark:text-[#c3c0ff]">
            <LayersIcon size={26} />
          </div>
          <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white">
            {cards.length === 0 ? "Your Flashcards Studio is Ready" : "No Matching Flashcards"}
          </h3>
          <p className="mx-auto max-w-md text-xs text-[#464555] dark:text-slate-300">
            {cards.length === 0
              ? "Create custom Q&A flashcards or let AI extract key concepts from your books and highlights."
              : "Try clearing your search filter or switching to All Cards."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Button size="sm" onClick={openCreateModal}>
              <PlusIcon size={14} />
              Create Flashcard
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!genBookId && books[0]?.id) setGenBookId(books[0].id);
                setIsGenerateOpen(true);
              }}
            >
              <SparklesIcon size={14} />
              AI Generate Deck
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCards.map((card) => {
            const isRevealed = Boolean(revealedCards[card.id]);
            return (
              <article
                key={card.id}
                className="glass-card glass-card-hover flex flex-col justify-between rounded-[2rem] p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-[10px] font-bold uppercase tracking-wider ring-1 ${
                        STATUS_STYLES[card.cardStatus]
                      }`}
                    >
                      {card.cardStatus === "due" ? "Due Now" : card.cardStatus}
                    </span>

                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-[10px] font-semibold capitalize ring-1 ${
                        DIFFICULTY_STYLES[card.difficulty] || DIFFICULTY_STYLES.medium
                      }`}
                    >
                      {card.difficulty}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold leading-snug text-[#1E1B4B] dark:text-white line-clamp-3">
                    {card.question}
                  </h3>

                  <button
                    type="button"
                    onClick={() =>
                      setRevealedCards((prev) => ({
                        ...prev,
                        [card.id]: !prev[card.id],
                      }))
                    }
                    className="glass-subtle w-full rounded-2xl p-3 text-left transition-colors hover:bg-white/75 dark:hover:bg-white/10"
                  >
                    <span className="block font-label text-[10px] font-semibold uppercase tracking-wider text-[#777587] dark:text-slate-400">
                      {isRevealed ? "Answer" : "Tap to reveal answer"}
                    </span>
                    <p
                      className={`mt-1 text-xs text-[#464555] dark:text-slate-200 ${
                        isRevealed ? "" : "line-clamp-1 blur-[3px] select-none opacity-65"
                      }`}
                    >
                      {card.answer}
                    </p>
                  </button>
                </div>

                <div className="glass-divider mt-4 flex items-center justify-between gap-2 border-t pt-3">
                  <Link
                    href={`/read/${card.bookRouteId}${card.page ? `#page=${card.page}` : ""}`}
                    className="min-w-0 flex-1 truncate font-label text-[11px] font-semibold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
                    title={card.book.title}
                  >
                    {card.book.title}
                    {card.page ? ` • p.${card.page}` : ""}
                  </Link>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startStudySession([card, ...filteredCards.filter((c) => c.id !== card.id)])}
                      title="Study this card"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#4F46E5] transition-colors hover:bg-indigo-500/12 dark:text-[#c3c0ff]"
                    >
                      <ZapIcon size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(card)}
                      title="Edit flashcard"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#464555] transition-colors hover:bg-indigo-500/12 hover:text-[#4F46E5] dark:text-slate-300"
                    >
                      <EditIcon size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      title="Delete flashcard"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[#464555] transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-slate-300"
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 3D Flip Study Session Overlay */}
      {isStudyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Flashcard Study Session"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181445]/55 p-4 backdrop-blur-md animate-fade-in"
        >
          <div className="glass-modal relative w-full max-w-2xl rounded-[2.25rem] p-5 sm:p-7">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 px-3 py-1 font-label text-xs font-bold text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff]">
                  <LayersIcon size={13} />
                  {sessionComplete
                    ? "Session Complete"
                    : `Card ${studyIndex + 1} of ${studyQueue.length}`}
                </span>
                {!sessionComplete && currentStudyCard && (
                  <span className="truncate font-label text-xs font-medium text-[#464555] dark:text-slate-300">
                    {currentStudyCard.book.title}
                    {currentStudyCard.page ? ` • Page ${currentStudyCard.page}` : ""}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsStudyOpen(false)}
                aria-label="Close study session"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#777587] hover:bg-indigo-500/10 hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:bg-white/10"
              >
                <XIcon size={18} />
              </button>
            </div>

            {/* Session Progress Bar */}
            {!sessionComplete && (
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-indigo-500/12 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#F59E0B] transition-all duration-300"
                  style={{
                    width: `${Math.round(((studyIndex + 1) / Math.max(1, studyQueue.length)) * 100)}%`,
                  }}
                />
              </div>
            )}

            {sessionComplete ? (
              <div className="py-10 text-center space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-tr from-[#4F46E5] to-[#7C3AED] text-white shadow-xl">
                  <CheckIcon size={28} />
                </div>
                <div>
                  <h2 className="text-2xl font-extrabold text-[#1E1B4B] dark:text-white">
                    Study Session Complete!
                  </h2>
                  <p className="mt-1 text-sm text-[#464555] dark:text-slate-300">
                    You reviewed {sessionReviewed}{" "}
                    {sessionReviewed === 1 ? "card" : "cards"} with{" "}
                    {sessionReviewed > 0
                      ? Math.round((sessionGoodCount / sessionReviewed) * 100)
                      : 100}
                    % strong recall.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Button
                    size="sm"
                    onClick={() => startStudySession(studyQueue)}
                  >
                    <RefreshIcon size={14} />
                    Study Again
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setIsStudyOpen(false)}
                  >
                    Return to Studio
                  </Button>
                </div>
              </div>
            ) : currentStudyCard ? (
              <div className="mt-5 space-y-5">
                {/* 3D Flip Card */}
                <div
                  className="flashcard-perspective cursor-pointer"
                  onClick={() => setIsFlipped((v) => !v)}
                >
                  <div
                    className={`flashcard-inner min-h-[260px] sm:min-h-[290px] w-full ${
                      isFlipped ? "is-flipped" : ""
                    }`}
                  >
                    {/* Front (Question) */}
                    <div className="flashcard-face glass-card absolute inset-0 flex flex-col justify-between rounded-[2rem] p-6 sm:p-8 text-center">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#777587] dark:text-slate-400">
                        <span className="uppercase tracking-wider">Question</span>
                        {currentStudyCard.chapter && (
                          <span className="truncate max-w-[200px]">
                            {currentStudyCard.chapter}
                          </span>
                        )}
                      </div>

                      <p className="my-auto text-base sm:text-xl font-bold leading-relaxed text-[#1E1B4B] dark:text-white">
                        {currentStudyCard.question}
                      </p>

                      <span className="font-label text-xs text-[#4F46E5] dark:text-[#c3c0ff]">
                        Click card or press Space to reveal answer
                      </span>
                    </div>

                    {/* Back (Answer) */}
                    <div className="flashcard-face flashcard-back glass-hero absolute inset-0 flex flex-col justify-between rounded-[2rem] p-6 sm:p-8 text-center text-white">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#e2dfff]">
                        <span className="uppercase tracking-wider">Answer</span>
                        <span>
                          Ease {currentStudyCard.easeFactor.toFixed(2)} • Rep{" "}
                          {currentStudyCard.repetition}
                        </span>
                      </div>

                      <p className="my-auto text-sm sm:text-lg font-semibold leading-relaxed text-white">
                        {currentStudyCard.answer}
                      </p>

                      <span className="font-label text-xs text-[#e2dfff]">
                        Rate recall below (keys 1–4)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rating Controls */}
                {isFlipped ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {(
                      [
                        {
                          rating: 1 as const,
                          label: "Again",
                          keyHint: "1",
                          style:
                            "bg-rose-500/14 text-rose-700 ring-rose-500/30 hover:bg-rose-500/22 dark:text-rose-300",
                        },
                        {
                          rating: 2 as const,
                          label: "Hard",
                          keyHint: "2",
                          style:
                            "bg-amber-400/18 text-amber-800 ring-amber-400/35 hover:bg-amber-400/28 dark:text-amber-300",
                        },
                        {
                          rating: 3 as const,
                          label: "Good",
                          keyHint: "3",
                          style:
                            "bg-indigo-500/15 text-[#4F46E5] ring-indigo-500/30 hover:bg-indigo-500/25 dark:text-[#c3c0ff]",
                        },
                        {
                          rating: 4 as const,
                          label: "Easy",
                          keyHint: "4",
                          style:
                            "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 hover:bg-emerald-500/25 dark:text-emerald-300",
                        },
                      ] as const
                    ).map((btn) => {
                      const nextDays = currentStudyCard.nextIntervals?.[btn.rating] ?? 1;
                      return (
                        <button
                          key={btn.rating}
                          type="button"
                          disabled={submittingReview}
                          onClick={() => handleRateStudyCard(btn.rating)}
                          className={`flex flex-col items-center justify-center rounded-2xl px-3 py-2.5 font-label ring-1 transition-all active:scale-95 ${btn.style}`}
                        >
                          <span className="text-xs font-bold">
                            {btn.keyHint}. {btn.label}
                          </span>
                          <span className="text-[10px] opacity-80">
                            {formatIntervalLabel(nextDays)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/read/${currentStudyCard.bookRouteId}${
                        currentStudyCard.page ? `#page=${currentStudyCard.page}` : ""
                      }`}
                      className="font-label text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
                    >
                      Open Book Reference →
                    </Link>
                    <Button size="sm" onClick={() => setIsFlipped(true)}>
                      Show Answer
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Create / Edit Flashcard Modal */}
      {isEditorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingCard ? "Edit Flashcard" : "Create Flashcard"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181445]/50 p-4 backdrop-blur-md"
        >
          <div className="glass-modal w-full max-w-lg rounded-[2rem] p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                {editingCard ? "Edit Flashcard" : "Create Flashcard"}
              </h2>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#777587] hover:bg-indigo-500/10"
              >
                <XIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveCard} className="mt-4 space-y-3.5">
              {!editingCard && (
                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Book
                  </label>
                  <select
                    value={formBookId}
                    onChange={(e) => setFormBookId(e.target.value)}
                    className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs font-medium outline-none"
                  >
                    {books.length === 0 ? (
                      <option value="">No books in library</option>
                    ) : (
                      books.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                  Question / Prompt
                </label>
                <textarea
                  rows={2}
                  required
                  value={formQuestion}
                  onChange={(e) => setFormQuestion(e.target.value)}
                  placeholder="What is the core concept or definition?"
                  className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                  Answer / Explanation
                </label>
                <textarea
                  rows={3}
                  required
                  value={formAnswer}
                  onChange={(e) => setFormAnswer(e.target.value)}
                  placeholder="Write a clear, memorable answer..."
                  className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    Chapter (optional)
                  </label>
                  <input
                    type="text"
                    value={formChapter}
                    onChange={(e) => setFormChapter(e.target.value)}
                    placeholder="Ch. 3"
                    className="glass-input mt-1 w-full rounded-2xl px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    Page #
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formPage}
                    onChange={(e) => setFormPage(e.target.value)}
                    placeholder="42"
                    className="glass-input mt-1 w-full rounded-2xl px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    Difficulty
                  </label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => setFormDifficulty(e.target.value as Difficulty)}
                    className="glass-input mt-1 w-full rounded-2xl px-3 py-2 text-xs outline-none"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditorOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={savingCard}>
                  {savingCard ? <Spinner size="sm" /> : editingCard ? "Save Changes" : "Create Card"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Generate Flashcards Modal */}
      {isGenerateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Generate Flashcards"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181445]/50 p-4 backdrop-blur-md"
        >
          <div className="glass-modal w-full max-w-md rounded-[2rem] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SparklesIcon size={18} className="text-[#F59E0B]" />
                <h2 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                  AI Flashcard Generator
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsGenerateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#777587] hover:bg-indigo-500/10"
              >
                <XIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleGenerate} className="mt-4 space-y-4">
              <div>
                <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                  Source Book
                </label>
                <select
                  value={genBookId}
                  onChange={(e) => setGenBookId(e.target.value)}
                  className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2.5 text-xs font-medium outline-none"
                >
                  {books.length === 0 ? (
                    <option value="">No books available</option>
                  ) : (
                    books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <span className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200 mb-1.5">
                  Generation Source
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGenSource("book")}
                    className={`rounded-2xl px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                      genSource === "book"
                        ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                        : "glass-subtle text-[#464555] dark:text-slate-200"
                    }`}
                  >
                    Book Content (RAG)
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenSource("highlights")}
                    className={`rounded-2xl px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                      genSource === "highlights"
                        ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                        : "glass-subtle text-[#464555] dark:text-slate-200"
                    }`}
                  >
                    Highlights & Notes
                  </button>
                </div>
              </div>

              {genSource === "book" && (
                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Focus Page (optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={genPage}
                    onChange={(e) => setGenPage(e.target.value)}
                    placeholder="Leave blank for general summary"
                    className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsGenerateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={generating || !genBookId}>
                  {generating ? (
                    <>
                      <Spinner size="sm" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <SparklesIcon size={14} />
                      Generate Cards
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
