"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { BookMeta } from "@/lib/types";
import { Button, MenuHeroCard, ModalPortal, Spinner } from "./ui";
import { useToast } from "./ui/Toast";
import AuthPromptModal from "./AuthPromptModal";
import BookThumbnailImg from "./BookThumbnailImg";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CheckIcon,
  EditIcon,
  GridIcon,
  LayersIcon,
  PlayIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  SparklesIcon,
  StarIcon,
  TrashIcon,
  UploadCloudIcon,
  VolumeIcon,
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
  imageUrl?: string | null;
  phonetic?: string | null;
  audioUrl?: string | null;
  partOfSpeech?: string | null;
  example?: string | null;
  synonyms?: string | null;
  antonyms?: string | null;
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
  learning?: number;
  mastered: number;
  previewImages?: string[];
  lastReviewedAt?: string | null;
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

  const [studioView, setStudioView] = useState<"collections" | "cards">(
    initialBookParam !== "all" ? "cards" : "collections"
  );
  const [selectedBookId, setSelectedBookId] = useState<string>(initialBookParam);
  const [statusFilter, setStatusFilter] = useState<"all" | CardStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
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
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formPhonetic, setFormPhonetic] = useState("");
  const [formAudioUrl, setFormAudioUrl] = useState("");
  const [formPartOfSpeech, setFormPartOfSpeech] = useState("");
  const [formExample, setFormExample] = useState("");
  const [formSynonyms, setFormSynonyms] = useState("");
  const [formAntonyms, setFormAntonyms] = useState("");
  const [fetchingWordMedia, setFetchingWordMedia] = useState(false);
  const [savingCard, setSavingCard] = useState(false);

  // AI Generate Modal
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [genBookId, setGenBookId] = useState("");
  const [genSource, setGenSource] = useState<"book" | "highlights">("book");
  const [genPage, setGenPage] = useState("");
  const [generating, setGenerating] = useState(false);

  // Split File / Book into Vocabulary Words Modal
  const [isSplitOpen, setIsSplitOpen] = useState(false);
  const [splitMode, setSplitMode] = useState<"file" | "book">("file");
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitBookId, setSplitBookId] = useState("");
  const [splitMaxWords, setSplitMaxWords] = useState(20);
  const [splitMinLen, setSplitMinLen] = useState(5);
  const [splitIncludeImages, setSplitIncludeImages] = useState(true);
  const [splitting, setSplitting] = useState(false);
  const [pipelineState, setPipelineState] = useState<{
    active: boolean;
    stage: "collecting" | "extracting" | "splitting" | "enriching" | "saving" | "done" | "error";
    progress: number;
    message: string;
    words: string[];
    imagesFound: number;
    extractedCount: number;
    pagesProcessed: number;
    error: string | null;
  }>({
    active: false,
    stage: "collecting",
    progress: 0,
    message: "",
    words: [],
    imagesFound: 0,
    extractedCount: 0,
    pagesProcessed: 0,
    error: null,
  });

  const playWordAudio = useCallback((word: string, audioUrl?: string | null) => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.play().catch(() => {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(word));
        }
      });
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(word));
    }
  }, []);

  const fetchStudioData = useCallback(async () => {
    try {
      const [fcRes, booksRes] = await Promise.all([
        fetch("/api/learning/flashcards", { cache: "no-store" }),
        fetch("/api/books", { cache: "no-store" }),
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
    setFormImageUrl("");
    setFormPhonetic("");
    setFormAudioUrl("");
    setFormPartOfSpeech("");
    setFormExample("");
    setFormSynonyms("");
    setFormAntonyms("");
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
    setFormImageUrl(card.imageUrl || "");
    setFormPhonetic(card.phonetic || "");
    setFormAudioUrl(card.audioUrl || "");
    setFormPartOfSpeech(card.partOfSpeech || "");
    setFormExample(card.example || "");
    setFormSynonyms(card.synonyms || "");
    setFormAntonyms(card.antonyms || "");
    setIsEditorOpen(true);
  };

  const handleAutoFetchWordMedia = async () => {
    const term = formQuestion.trim();
    if (!term) {
      showToast("Enter a word or phrase first.", "info");
      return;
    }
    setFetchingWordMedia(true);
    try {
      const res = await fetch(
        `/api/learning/flashcards/word-media?word=${encodeURIComponent(term)}`
      );
      const data = await res.json();
      if (!res.ok || !data.media) throw new Error("Lookup failed");
      const m = data.media;
      if (m.imageUrl) setFormImageUrl(m.imageUrl);
      if (m.answer && !formAnswer.trim()) setFormAnswer(m.answer);
      if (m.phonetic) setFormPhonetic(m.phonetic);
      if (m.audioUrl) setFormAudioUrl(m.audioUrl);
      if (m.partOfSpeech) setFormPartOfSpeech(m.partOfSpeech);
      if (m.example) setFormExample(m.example);
      if (m.synonyms) setFormSynonyms(m.synonyms);
      if (m.antonyms) setFormAntonyms(m.antonyms);
      showToast(
        m.imageUrl
          ? `Fetched free image (${m.imageSource || "web"}) & dictionary info!`
          : "Fetched dictionary info (no image found for this term).",
        "success"
      );
    } catch {
      showToast("Could not fetch free image/meaning right now.", "error");
    } finally {
      setFetchingWordMedia(false);
    }
  };

  const handleSplitFileOrBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (splitMode === "file" && !splitFile) {
      showToast("Please choose a PDF, TXT, or MD file first.", "error");
      return;
    }
    if (splitMode === "book" && !splitBookId) {
      showToast("Please select a book from your library.", "error");
      return;
    }

    setSplitting(true);
    setPipelineState({
      active: true,
      stage: "collecting",
      progress: 6,
      message:
        splitMode === "file"
          ? `Preparing "${splitFile?.name || "file"}"...`
          : "Collecting book from library...",
      words: [],
      imagesFound: 0,
      extractedCount: 0,
      pagesProcessed: 0,
      error: null,
    });

    try {
      let res: Response;
      if (splitMode === "file" && splitFile) {
        const form = new FormData();
        form.append("file", splitFile);
        if (splitBookId) form.append("bookId", splitBookId);
        form.append("maxWords", String(splitMaxWords));
        form.append("minLength", String(splitMinLen));
        form.append("includeImages", String(splitIncludeImages));
        res = await fetch("/api/learning/flashcards/from-file?stream=1", {
          method: "POST",
          body: form,
        });
      } else {
        res = await fetch("/api/learning/flashcards/from-file?stream=1", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookId: splitBookId,
            maxWords: splitMaxWords,
            minLength: splitMinLen,
            includeImages: splitIncludeImages,
          }),
        });
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error("Streaming response unavailable");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processLine = async (rawLine: string) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return;
        const ev = JSON.parse(trimmed);
        if (ev.type === "progress") {
          setPipelineState((prev) => ({
            ...prev,
            stage: ev.stage || prev.stage,
            progress: typeof ev.progress === "number" ? ev.progress : prev.progress,
            message: ev.message || prev.message,
            words: Array.isArray(ev.words) ? ev.words : prev.words,
            imagesFound:
              typeof ev.imagesFound === "number" ? ev.imagesFound : prev.imagesFound,
          }));
        } else if (ev.type === "complete") {
          setPipelineState((prev) => ({
            ...prev,
            stage: "done",
            progress: 100,
            message: ev.message || "Conversion complete!",
            extractedCount: ev.extractedCount || 0,
            pagesProcessed: ev.pagesProcessed || 0,
            imagesFound: ev.imagesFound ?? prev.imagesFound,
          }));
          showToast(
            `Created ${ev.extractedCount || 0} vocabulary word flashcards!`,
            "success"
          );
          setSplitFile(null);
          setSelectedBookId("all");
          setStatusFilter("all");
          setSearchQuery("");
          await fetchStudioData();
        } else if (ev.type === "error") {
          throw new Error(ev.error || "Conversion failed");
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          if (buffer.trim()) {
            await processLine(buffer);
          }
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          await processLine(line);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to split file into flashcards";
      setPipelineState((prev) => ({
        ...prev,
        stage: "error",
        error: msg,
        message: msg,
      }));
      showToast(msg, "error");
    } finally {
      setSplitting(false);
    }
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
            imageUrl: formImageUrl.trim() || null,
            phonetic: formPhonetic.trim() || null,
            audioUrl: formAudioUrl.trim() || null,
            partOfSpeech: formPartOfSpeech.trim() || null,
            example: formExample.trim() || null,
            synonyms: formSynonyms.trim() || null,
            antonyms: formAntonyms.trim() || null,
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
            imageUrl: formImageUrl.trim() || undefined,
            phonetic: formPhonetic.trim() || undefined,
            audioUrl: formAudioUrl.trim() || undefined,
            partOfSpeech: formPartOfSpeech.trim() || undefined,
            example: formExample.trim() || undefined,
            synonyms: formSynonyms.trim() || undefined,
            antonyms: formAntonyms.trim() || undefined,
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

        <MenuHeroCard
          theme="violet"
          icon={<LayersIcon size={19} />}
          title="Flashcards Studio"
          eyebrow="SM-2 Spaced Repetition"
          description="Turn every eBook, highlight, and study note into interactive 3D flashcards powered by adaptive reviews."
          rightSlot={
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-fuchsia-600 px-4 py-2 font-label text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(124,58,237,0.5)] transition-all hover:opacity-95 active:scale-95"
            >
              <SparklesIcon size={14} />
              <span>Sign In to Open Studio</span>
            </button>
          }
        />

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

      {/* Compact Flashcards Studio Menu Banner */}
      <MenuHeroCard
        theme="violet"
        icon={<LayersIcon size={19} />}
        title="Flashcards Studio"
        eyebrow={`${stats.dueCount} Due Now`}
        badges={
          <span className="glass-subtle rounded-full px-2.5 py-0.5 font-label text-[10px] font-medium text-[#464555] dark:text-slate-300">
            {stats.reviewedToday} Today • {stats.masteredCount} Mastered
          </span>
        }
        description="Review due cards with adaptive SM-2 intervals, create custom Q&A cards, or generate decks from your books."
        rightSlot={
          <>
            <button
              type="button"
              onClick={() => startStudySession()}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-fuchsia-600 px-3.5 py-2 font-label text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(124,58,237,0.5)] transition-all hover:opacity-95 active:scale-95"
            >
              <ZapIcon size={13} />
              <span>
                Review ({filteredCards.filter((c) => c.isDue).length || filteredCards.length})
              </span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-label text-xs font-semibold text-[#1E1B4B] transition-all hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12 active:scale-95"
            >
              <PlusIcon size={13} />
              <span>Create</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!splitBookId && books[0]?.id) setSplitBookId(books[0].id);
                setIsSplitOpen(true);
              }}
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-label text-xs font-semibold text-emerald-700 transition-all hover:bg-white/80 dark:text-emerald-300 dark:hover:bg-white/12 active:scale-95"
            >
              <UploadCloudIcon size={13} />
              <span>File → Words</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!genBookId && books[0]?.id) setGenBookId(books[0].id);
                setIsGenerateOpen(true);
              }}
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-label text-xs font-semibold text-[#7C3AED] transition-all hover:bg-white/80 dark:text-[#d2bbff] dark:hover:bg-white/12 active:scale-95"
            >
              <SparklesIcon size={13} className="text-[#F59E0B]" />
              <span>AI Generate</span>
            </button>
          </>
        }
      />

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

      {/* Noji-Style Collections / Albums & View Switcher */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="glass-card inline-flex items-center gap-1 rounded-full p-1">
          <button
            type="button"
            onClick={() => {
              setStudioView("collections");
              setSelectedBookId("all");
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-all ${
              studioView === "collections"
                ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                : "text-[#464555] hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <GridIcon size={13} />
            <span>Collections ({decks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioView("cards")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-all ${
              studioView === "cards"
                ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                : "text-[#464555] hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <LayersIcon size={13} />
            <span>All Cards ({cards.length})</span>
          </button>
        </div>

        {studioView === "cards" && selectedBookId !== "all" && (
          <button
            type="button"
            onClick={() => {
              setSelectedBookId("all");
              setStudioView("collections");
            }}
            className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold text-[#4F46E5] hover:bg-white/80 dark:text-[#c3c0ff] dark:hover:bg-white/12"
          >
            <ArrowLeftIcon size={13} />
            <span>Back to Collections</span>
          </button>
        )}
      </section>

      {/* Noji-Style Collections / Albums Grid */}
      {studioView === "collections" && !loading && (
        <section className="space-y-4">
          {decks.length === 0 ? (
            <div className="glass-card rounded-[2rem] p-10 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/12 text-[#7C3AED] dark:text-[#d2bbff]">
                <LayersIcon size={26} />
              </div>
              <h2 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                Create Your First Flashcard Collection
              </h2>
              <p className="mx-auto max-w-md text-xs text-[#464555] dark:text-slate-300">
                Split any book or PDF file into visual vocabulary albums, or create cards manually to start spaced-repetition active recall.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Button
                  size="sm"
                  onClick={() => {
                    if (!splitBookId && books[0]?.id) setSplitBookId(books[0].id);
                    setIsSplitOpen(true);
                  }}
                >
                  <UploadCloudIcon size={14} />
                  Split Book / File into Words
                </Button>
                <Button size="sm" variant="secondary" onClick={openCreateModal}>
                  <PlusIcon size={14} />
                  Create Card
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Featured Daily Review Mix Album */}
              {stats.dueCount > 0 && (
                <article className="glass-card glass-card-hover group relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] p-5 ring-1 ring-[#7C3AED]/30">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#F59E0B]" />
                  <div className="space-y-3">
                    <div className="relative flex h-28 items-center justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#7C3AED] p-4 text-white shadow-inner">
                      <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
                      <div className="relative z-10 space-y-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2.5 py-0.5 font-label text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                          <ZapIcon size={10} className="text-[#F59E0B]" />
                          Daily Mix
                        </span>
                        <h3 className="text-base font-extrabold leading-tight">
                          Today&apos;s Active Recall
                        </h3>
                        <p className="text-[11px] text-[#e2dfff]">
                          {stats.dueCount} cards ready across {decks.length} collections
                        </p>
                      </div>
                      <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md ring-1 ring-white/30">
                        <PlayIcon size={18} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                      <span>{stats.reviewedToday} reviewed today</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {stats.retentionRate}% retention
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startStudySession(cards.filter((c) => c.isDue))}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 py-2 font-label text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5)] transition-all hover:opacity-95 active:scale-95"
                    >
                      <PlayIcon size={12} />
                      <span>Start Daily Study</span>
                    </button>
                  </div>
                </article>
              )}

              {/* Per-Book Collection / Album Cards */}
              {decks.map((deck) => {
                const masteryPct =
                  deck.total > 0 ? Math.round((deck.mastered / deck.total) * 100) : 0;
                const deckCards = cards.filter(
                  (c) => c.bookId === deck.bookId || c.bookRouteId === deck.bookRouteId
                );
                const deckDueCards = deckCards.filter((c) => c.isDue);
                const validPreview = (deck.previewImages || []).filter(
                  (url) => !brokenImages[url]
                );

                return (
                  <article
                    key={deck.bookId}
                    className="glass-card glass-card-hover group relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] p-4 sm:p-5"
                  >
                    <div className="space-y-3">
                      {/* Album Cover Art / Photo Collage */}
                      <div
                        onClick={() => {
                          setSelectedBookId(deck.bookId);
                          setStudioView("cards");
                        }}
                        className="relative h-28 w-full cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500/15 via-violet-500/12 to-fuchsia-500/10 ring-1 ring-white/40 dark:ring-white/10"
                      >
                        {validPreview.length >= 2 ? (
                          <div className="grid h-full w-full grid-cols-3 gap-0.5">
                            {validPreview.slice(0, 3).map((imgUrl, i) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={`${deck.bookId}-p-${i}`}
                                src={imgUrl}
                                alt=""
                                loading="lazy"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [imgUrl]: true }))
                                }
                                className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                                  validPreview.length === 2 && i === 0 ? "col-span-2" : ""
                                }`}
                              />
                            ))}
                          </div>
                        ) : validPreview.length === 1 ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={validPreview[0]}
                            alt={deck.title}
                            loading="lazy"
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [validPreview[0]]: true,
                              }))
                            }
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center gap-3.5 p-3.5">
                            <BookThumbnailImg
                              bookId={deck.bookRouteId}
                              cover={deck.coverUrl}
                              title={deck.title}
                              className="h-20 w-14 shrink-0 rounded-xl shadow-md ring-1 ring-white/40"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-[#c3c0ff]">
                                Vocabulary Album
                              </span>
                              <p className="mt-0.5 line-clamp-2 text-xs font-bold text-[#1E1B4B] dark:text-white">
                                {deck.title}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Overlay Badges */}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b091e]/70 via-transparent to-transparent" />
                        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                          <span className="rounded-full bg-[#0b091e]/65 px-2.5 py-0.5 font-label text-[10px] font-bold text-white backdrop-blur-md ring-1 ring-white/15">
                            {deck.total} {deck.total === 1 ? "Card" : "Cards"}
                          </span>
                          {deck.due > 0 && (
                            <span className="rounded-full bg-amber-400/90 px-2.5 py-0.5 font-label text-[10px] font-extrabold text-[#1E1B4B] shadow-sm">
                              {deck.due} Due
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Album Info & Mastery Bar */}
                      <div className="space-y-1.5">
                        <h3
                          onClick={() => {
                            setSelectedBookId(deck.bookId);
                            setStudioView("cards");
                          }}
                          className="cursor-pointer truncate text-sm font-extrabold text-[#1E1B4B] hover:text-[#4F46E5] dark:text-white dark:hover:text-[#c3c0ff]"
                          title={deck.title}
                        >
                          {deck.title}
                        </h3>

                        <div className="flex items-center justify-between text-[11px] text-[#464555] dark:text-slate-300">
                          <span>
                            {deck.mastered} mastered • {deck.learning ?? Math.max(0, deck.total - deck.due - deck.mastered)} learning
                          </span>
                          <span className="font-label font-bold text-emerald-600 dark:text-emerald-400">
                            {masteryPct}%
                          </span>
                        </div>

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-500/12 dark:bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-emerald-500 transition-all duration-500"
                            style={{ width: `${Math.max(4, masteryPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Noji-Style Direct Start Study + Open Album Controls */}
                    <div className="glass-divider mt-4 flex items-center gap-2 border-t pt-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          startStudySession(
                            deckDueCards.length > 0 ? deckDueCards : deckCards
                          )
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-fuchsia-600 px-3.5 py-2 font-label text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(124,58,237,0.45)] transition-all hover:opacity-95 active:scale-95"
                      >
                        <PlayIcon size={11} />
                        <span>
                          {deck.due > 0 ? `Start (${deck.due})` : "Study Deck"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBookId(deck.bookId);
                          setStudioView("cards");
                        }}
                        className="glass-subtle rounded-full px-3.5 py-2 font-label text-xs font-semibold text-[#1E1B4B] transition-colors hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12"
                      >
                        Open Album
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Filter & Search Bar (Shown in Album / All Cards View) */}
      {studioView === "cards" && (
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
            placeholder="Search word, answer, synonym..."
            className="glass-input w-full rounded-full py-2 pl-9 pr-4 text-xs outline-none"
          />
        </div>
      </section>
      )}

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
      ) : studioView === "collections" ? null : filteredCards.length === 0 ? (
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

                  {card.imageUrl && !brokenImages[card.imageUrl] && (
                    <div className="relative h-32 w-full overflow-hidden rounded-2xl bg-indigo-500/8 ring-1 ring-white/50 dark:ring-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={card.imageUrl}
                        alt={card.question}
                        loading="lazy"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [card.imageUrl as string]: true,
                          }))
                        }
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold leading-snug text-[#1E1B4B] dark:text-white line-clamp-3">
                        {card.question}
                      </h3>
                      {(card.phonetic || card.partOfSpeech) && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {card.partOfSpeech && (
                            <span className="rounded-full bg-violet-500/12 px-2 py-0.5 font-label text-[10px] font-semibold text-[#7C3AED] dark:text-[#d2bbff]">
                              {card.partOfSpeech}
                            </span>
                          )}
                          {card.phonetic && (
                            <span className="font-mono text-[11px] text-[#777587] dark:text-slate-400">
                              {card.phonetic}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => playWordAudio(card.question, card.audioUrl)}
                      title="Listen pronunciation"
                      className="glass-subtle flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#4F46E5] hover:bg-white/80 dark:text-[#c3c0ff]"
                    >
                      <VolumeIcon size={13} />
                    </button>
                  </div>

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
                    {isRevealed && (card.synonyms || card.antonyms) && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {card.synonyms
                          ?.split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 3)
                          .map((syn) => (
                            <span
                              key={`syn-${syn}`}
                              className="rounded-full bg-emerald-500/14 px-2 py-0.5 font-label text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                            >
                              ≈ {syn}
                            </span>
                          ))}
                        {card.antonyms
                          ?.split(",")
                          .map((a) => a.trim())
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((ant) => (
                            <span
                              key={`ant-${ant}`}
                              className="rounded-full bg-rose-500/14 px-2 py-0.5 font-label text-[10px] font-semibold text-rose-700 dark:text-rose-300"
                            >
                              ≠ {ant}
                            </span>
                          ))}
                      </div>
                    )}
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
      <ModalPortal
        open={isStudyOpen}
        onClose={() => setIsStudyOpen(false)}
        ariaLabel="Flashcard Study Session"
        maxWidthClass="max-w-2xl"
      >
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

                      <div className="my-auto flex flex-col items-center gap-3">
                        {currentStudyCard.imageUrl && !brokenImages[currentStudyCard.imageUrl] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={currentStudyCard.imageUrl}
                            alt={currentStudyCard.question}
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [currentStudyCard.imageUrl as string]: true,
                              }))
                            }
                            className="h-28 w-44 rounded-2xl object-cover shadow-md ring-1 ring-white/50 dark:ring-white/15"
                          />
                        )}
                        <p className="text-base sm:text-xl font-bold leading-relaxed text-[#1E1B4B] dark:text-white">
                          {currentStudyCard.question}
                        </p>
                        {(currentStudyCard.phonetic || currentStudyCard.partOfSpeech) && (
                          <div className="flex items-center gap-2">
                            {currentStudyCard.partOfSpeech && (
                              <span className="rounded-full bg-violet-500/14 px-2.5 py-0.5 font-label text-[10px] font-semibold text-[#7C3AED] dark:text-[#d2bbff]">
                                {currentStudyCard.partOfSpeech}
                              </span>
                            )}
                            {currentStudyCard.phonetic && (
                              <span className="font-mono text-xs text-[#777587] dark:text-slate-300">
                                {currentStudyCard.phonetic}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playWordAudio(currentStudyCard.question, currentStudyCard.audioUrl);
                              }}
                              title="Play pronunciation"
                              className="glass-subtle flex h-7 w-7 items-center justify-center rounded-full text-[#4F46E5] dark:text-[#c3c0ff]"
                            >
                              <VolumeIcon size={13} />
                            </button>
                          </div>
                        )}
                      </div>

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

                      <div className="my-auto space-y-2.5">
                        <p className="text-sm sm:text-lg font-semibold leading-relaxed text-white">
                          {currentStudyCard.answer}
                        </p>
                        {currentStudyCard.example && (
                          <p className="mx-auto max-w-md rounded-xl bg-white/12 px-3 py-2 text-xs italic text-[#e2dfff]">
                            &ldquo;{currentStudyCard.example}&rdquo;
                          </p>
                        )}
                        {(currentStudyCard.synonyms || currentStudyCard.antonyms) && (
                          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                            {currentStudyCard.synonyms
                              ?.split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .slice(0, 4)
                              .map((syn) => (
                                <span
                                  key={`study-syn-${syn}`}
                                  className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 font-label text-[10px] font-semibold text-emerald-100 ring-1 ring-emerald-300/30"
                                >
                                  ≈ {syn}
                                </span>
                              ))}
                            {currentStudyCard.antonyms
                              ?.split(",")
                              .map((a) => a.trim())
                              .filter(Boolean)
                              .slice(0, 3)
                              .map((ant) => (
                                <span
                                  key={`study-ant-${ant}`}
                                  className="rounded-full bg-rose-400/20 px-2.5 py-0.5 font-label text-[10px] font-semibold text-rose-100 ring-1 ring-rose-300/30"
                                >
                                  ≠ {ant}
                                </span>
                              ))}
                          </div>
                        )}
                      </div>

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
      </ModalPortal>

      {/* Create / Edit Flashcard Modal */}
      <ModalPortal
        open={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        ariaLabel={editingCard ? "Edit Flashcard" : "Create Flashcard"}
        maxWidthClass="max-w-lg"
      >
            <div className="glass-divider flex items-center justify-between border-b pb-3.5">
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
                <div className="flex items-center justify-between gap-2">
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Word / Question
                  </label>
                  <button
                    type="button"
                    disabled={fetchingWordMedia}
                    onClick={handleAutoFetchWordMedia}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-1 font-label text-[10px] font-semibold text-[#4F46E5] hover:bg-indigo-500/20 dark:bg-indigo-400/18 dark:text-[#c3c0ff]"
                  >
                    {fetchingWordMedia ? <Spinner size="sm" /> : <SparklesIcon size={11} />}
                    <span>Auto-Fetch Free Image & Meaning</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  required
                  value={formQuestion}
                  onChange={(e) => setFormQuestion(e.target.value)}
                  placeholder="Enter a vocabulary word (e.g. Serendipity) or question..."
                  className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                  Image URL (auto-filled from Openverse / Wikipedia / Wikimedia)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="url"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="glass-input flex-1 rounded-2xl px-3.5 py-2 text-xs outline-none"
                  />
                  {formImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={formImageUrl}
                      alt="Preview"
                      className="h-9 w-12 shrink-0 rounded-lg object-cover ring-1 ring-white/40"
                    />
                  )}
                </div>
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

              <div className="glass-divider flex justify-end gap-2 border-t pt-4">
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
      </ModalPortal>

      {/* Split Book / File into Vocabulary Words Modal */}
      <ModalPortal
        open={isSplitOpen}
        onClose={() => {
          if (splitting) return;
          setIsSplitOpen(false);
          setPipelineState((prev) => ({ ...prev, active: false, error: null }));
        }}
        ariaLabel="Convert Book or File into Word Flashcards"
        maxWidthClass="max-w-lg"
      >
            <div className="glass-divider flex items-center justify-between border-b pb-3.5">
              <div className="flex items-center gap-2">
                <UploadCloudIcon size={18} className="text-emerald-500" />
                <h2 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                  {pipelineState.active
                    ? "Word Conversion Pipeline"
                    : "Split Book / File into Word Flashcards"}
                </h2>
              </div>
              {!splitting && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSplitOpen(false);
                    setPipelineState((prev) => ({ ...prev, active: false, error: null }));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#777587] hover:bg-indigo-500/10"
                >
                  <XIcon size={16} />
                </button>
              )}
            </div>

            {pipelineState.active ? (
              <div className="mt-4 space-y-4">
                {/* Overall Animated Pipeline Bar */}
                <div className="glass-subtle rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs font-bold text-[#1E1B4B] dark:text-white">
                      {pipelineState.stage === "done"
                        ? "Pipeline Completed"
                        : pipelineState.stage === "error"
                        ? "Pipeline Stopped"
                        : "Processing Collection..."}
                    </span>
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 font-label text-[11px] font-extrabold text-[#4F46E5] dark:bg-indigo-400/20 dark:text-[#c3c0ff]">
                      {pipelineState.progress}%
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-500/15 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        pipelineState.stage === "error"
                          ? "bg-rose-500"
                          : pipelineState.stage === "done"
                          ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                          : "pipeline-bar-flow bg-gradient-to-r from-emerald-400 via-[#4F46E5] to-[#7C3AED]"
                      }`}
                      style={{ width: `${Math.max(5, pipelineState.progress)}%` }}
                    />
                  </div>

                  <p className="text-xs text-[#464555] dark:text-slate-300">
                    {pipelineState.message}
                  </p>
                </div>

                {/* 5-Stage Connected Animated Pipeline Stepper */}
                <div className="relative space-y-2">
                  {(
                    [
                      { id: "collecting", label: "Collect Book / File", desc: "Read uploaded file or fetch from Google Drive" },
                      { id: "extracting", label: "Extract Text Pages", desc: "Parse PDF text layer or run OCR on scans" },
                      { id: "splitting", label: "Split Vocabulary Words", desc: "Tokenize, filter stop-words & rank key terms" },
                      { id: "enriching", label: "Fetch Free Images & Audio", desc: "Wikipedia, Openverse, Wikimedia & Dictionary API" },
                      { id: "saving", label: "Save to Study Deck", desc: "Store visual SM-2 cards in your library" },
                    ] as const
                  ).map((step, idx, arr) => {
                    const order = ["collecting", "extracting", "splitting", "enriching", "saving", "done"];
                    const currentIdx =
                      pipelineState.stage === "error"
                        ? -1
                        : order.indexOf(pipelineState.stage);
                    const isDone = pipelineState.stage === "done" || currentIdx > idx;
                    const isCurrent = pipelineState.stage === step.id;
                    const isLast = idx === arr.length - 1;

                    return (
                      <div key={step.id} className="relative">
                        {/* Vertical Flowing Connector Pipe between Steps */}
                        {!isLast && (
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute left-[27px] top-[38px] z-0 h-[18px] w-[2px] rounded-full transition-all duration-300 ${
                              isDone
                                ? "bg-emerald-500/75"
                                : isCurrent
                                ? "pipeline-connector-flow"
                                : "bg-indigo-500/15 dark:bg-white/10"
                            }`}
                          />
                        )}

                        <div
                          className={`relative z-10 flex items-center gap-3 rounded-2xl px-3.5 py-2.5 transition-all duration-300 ${
                            isCurrent
                              ? "pipeline-active-row glass-menu-inner scale-[1.01] ring-1 ring-[#6366F1]/60 shadow-[0_8px_24px_-8px_rgba(79,70,229,0.45)]"
                              : isDone
                              ? "glass-subtle opacity-95"
                              : "opacity-50"
                          }`}
                        >
                          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
                            {isCurrent && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-0 rounded-full bg-[#6366F1]/45 animate-ping"
                              />
                            )}
                            <div
                              className={`relative flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-transform duration-300 ${
                                isDone
                                  ? "bg-emerald-500 text-white shadow-sm"
                                  : isCurrent
                                  ? "bg-gradient-to-tr from-[#4F46E5] to-[#7C3AED] text-white shadow-md"
                                  : "bg-indigo-500/12 text-[#777587] dark:bg-white/10 dark:text-slate-400"
                              }`}
                            >
                              {isDone ? (
                                <CheckIcon size={13} />
                              ) : isCurrent ? (
                                <span className="h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                              ) : (
                                idx + 1
                              )}
                            </div>
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#1E1B4B] dark:text-white">
                              {step.label}
                            </p>
                            <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                              {step.desc}
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 font-label text-[10px] font-bold uppercase tracking-wider ${
                              isDone
                                ? "text-emerald-600 dark:text-emerald-400"
                                : isCurrent
                                ? "text-[#4F46E5] dark:text-[#c3c0ff]"
                                : "text-[#777587] dark:text-slate-500"
                            }`}
                          >
                            {isCurrent && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] animate-pulse" />
                            )}
                            {isDone ? "Done" : isCurrent ? "Running" : "Queued"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Collected Words Ribbon */}
                {pipelineState.words.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block font-label text-[10px] font-semibold uppercase tracking-wider text-[#777587] dark:text-slate-400">
                      Collected Words Preview
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {pipelineState.words.map((w, i) => (
                        <span
                          key={w}
                          style={{ "--i": i } as React.CSSProperties}
                          className="stagger-item glass-subtle rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold capitalize text-[#4F46E5] dark:text-[#c3c0ff]"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Pipeline Completion / Error Footer */}
                {(pipelineState.stage === "done" || pipelineState.stage === "error") && (
                  <div className="glass-divider flex items-center justify-between gap-2 border-t pt-4">
                    {pipelineState.stage === "done" ? (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {pipelineState.extractedCount} cards • {pipelineState.imagesFound} images •{" "}
                        {pipelineState.pagesProcessed} pages
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 truncate">
                        Conversion failed
                      </span>
                    )}

                    <div className="flex items-center gap-2 shrink-0">
                      {pipelineState.stage === "error" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setPipelineState((prev) => ({
                              ...prev,
                              active: false,
                              error: null,
                            }))
                          }
                        >
                          Try Again
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          onClick={async () => {
                            setIsSplitOpen(false);
                            setPipelineState((prev) => ({ ...prev, active: false }));
                            setSelectedBookId("all");
                            setStatusFilter("all");
                            setSearchQuery("");
                            await fetchStudioData();
                          }}
                        >
                          <CheckIcon size={14} />
                          Done &amp; View Cards
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
            <p className="mt-2.5 text-xs text-[#464555] dark:text-slate-300">
              Extract vocabulary words from a PDF, TXT, or MD file (or an existing library book) and auto-enrich with free images (Wikipedia, Openverse, Wikimedia) &amp; pronunciation.
            </p>

            <form onSubmit={handleSplitFileOrBook} className="mt-4 space-y-4">
              {/* Source Mode Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSplitMode("file")}
                  className={`rounded-2xl px-3 py-2 text-xs font-semibold transition-all ${
                    splitMode === "file"
                      ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm"
                      : "glass-subtle text-[#464555] dark:text-slate-200"
                  }`}
                >
                  Upload File (.pdf / .txt / .md)
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode("book")}
                  className={`rounded-2xl px-3 py-2 text-xs font-semibold transition-all ${
                    splitMode === "book"
                      ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm"
                      : "glass-subtle text-[#464555] dark:text-slate-200"
                  }`}
                >
                  Existing Library Book
                </button>
              </div>

              {splitMode === "file" ? (
                <div className="space-y-3">
                  <div>
                    <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                      Choose Book or Text File
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.txt,.md,.csv"
                      onChange={(e) => setSplitFile(e.target.files?.[0] || null)}
                      className="glass-input mt-1 w-full rounded-2xl px-3 py-2 text-xs outline-none file:mr-3 file:rounded-full file:border-0 file:bg-indigo-500/15 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#4F46E5] dark:file:text-[#c3c0ff]"
                    />
                  </div>

                  {books.length > 0 && (
                    <div>
                      <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                        Attach to Book Deck (optional)
                      </label>
                      <select
                        value={splitBookId}
                        onChange={(e) => setSplitBookId(e.target.value)}
                        className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs font-medium outline-none"
                      >
                        {books.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Library Book to Split
                  </label>
                  <select
                    value={splitBookId}
                    onChange={(e) => setSplitBookId(e.target.value)}
                    className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2.5 text-xs font-medium outline-none"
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Max Words
                  </label>
                  <div className="mt-1 flex gap-1.5">
                    {[10, 20, 30, 40].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSplitMaxWords(n)}
                        className={`flex-1 rounded-full py-1.5 font-label text-[11px] font-semibold transition-all ${
                          splitMaxWords === n
                            ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white"
                            : "glass-subtle text-[#464555] dark:text-slate-200"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Min Word Length
                  </label>
                  <div className="mt-1 flex gap-1.5">
                    {[4, 5, 6, 7].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSplitMinLen(n)}
                        className={`flex-1 rounded-full py-1.5 font-label text-[11px] font-semibold transition-all ${
                          splitMinLen === n
                            ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white"
                            : "glass-subtle text-[#464555] dark:text-slate-200"
                        }`}
                      >
                        {n}+
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="glass-subtle flex cursor-pointer items-center justify-between rounded-2xl px-3.5 py-2.5">
                <div>
                  <span className="block text-xs font-bold text-[#1E1B4B] dark:text-white">
                    Auto-fetch Free Images &amp; Pronunciation
                  </span>
                  <span className="block text-[11px] text-[#464555] dark:text-slate-300">
                    Uses Wikipedia, Openverse, Wikimedia &amp; Free Dictionary API
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={splitIncludeImages}
                  onChange={(e) => setSplitIncludeImages(e.target.checked)}
                  className="h-4 w-4 accent-[#4F46E5]"
                />
              </label>

              <div className="glass-divider flex justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsSplitOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={splitting}>
                  <UploadCloudIcon size={14} />
                  Generate Word Cards
                </Button>
              </div>
            </form>
              </>
            )}
      </ModalPortal>

      {/* AI Generate Flashcards Modal */}
      <ModalPortal
        open={isGenerateOpen}
        onClose={() => setIsGenerateOpen(false)}
        ariaLabel="AI Generate Flashcards"
        maxWidthClass="max-w-md"
      >
            <div className="glass-divider flex items-center justify-between border-b pb-3.5">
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

              <div className="glass-divider flex justify-end gap-2 border-t pt-4">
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
      </ModalPortal>
    </div>
  );
}
