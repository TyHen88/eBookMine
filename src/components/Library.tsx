"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BookMeta } from "@/lib/types";
import BookCard from "./BookCard";
import BookDetailModal from "./BookDetailModal";
import { BookSkeletonGrid, MenuHeroCard, SearchInput, Select, Spinner } from "./ui";
import {
  BookOpenIcon,
  GridIcon,
  ListIcon,
  SparklesIcon,
  StarIcon,
} from "./ui/icons";

import { useToast } from "./ui/Toast";
import { useSession } from "next-auth/react";
import BookThumbnailImg from "./BookThumbnailImg";
import { prefetchPdf } from "@/lib/pdfCache";

const PAGE_SIZE = 12;

type ShelfTab = "all" | "reading" | "unread" | "completed" | "favorites";
type SortOption = "recent" | "last_read" | "title" | "author" | "progress";
type LanguageFilter = "all" | "en" | "km";

const TAB_LABELS: Record<ShelfTab, string> = {
  all: "All",
  reading: "Reading",
  unread: "Unread",
  completed: "Done",
  favorites: "Favorites",
};

export default function Library() {
  const { showToast } = useToast();
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === "ADMIN" || (session as any)?.isOwner === true;

  const [books, setBooks] = useState<BookMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<ShelfTab>("all");
  const [category, setCategory] = useState<string>("");
  const [selectedLang, setSelectedLang] = useState<LanguageFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [editing, setEditing] = useState<BookMeta | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [continueItems, setContinueItems] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/books")
      .then((r) => r.json())
      .then((d) => setBooks(d.books ?? []))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));

    fetch("/api/reading/continue")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items)) setContinueItems(d.items);
      })
      .catch(() => {});
  }, []);

  // Most recent continue item for top Hero banner
  const topContinue = continueItems.length > 0 ? continueItems[0] : null;

  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => {
      if (b.category && b.category !== "Other") set.add(b.category);
    });
    return Array.from(set).sort();
  }, [books]);

  const languageCounts = useMemo(() => {
    let en = 0;
    let km = 0;
    books.forEach((b) => {
      if (b.language === "km") km++;
      else en++;
    });
    return { all: books.length, en, km };
  }, [books]);

  // Reset visible count when filters change
  const [prevFilter, setPrevFilter] = useState({ query, activeTab, category, sortBy, selectedLang });
  if (
    prevFilter.query !== query ||
    prevFilter.activeTab !== activeTab ||
    prevFilter.category !== category ||
    prevFilter.sortBy !== sortBy ||
    prevFilter.selectedLang !== selectedLang
  ) {
    setPrevFilter({ query, activeTab, category, sortBy, selectedLang });
    setVisible(PAGE_SIZE);
  }

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = books.filter((b) => {
      const pct = b.pageCount && b.lastPage > 1 ? Math.min(100, Math.round((b.lastPage / b.pageCount) * 100)) : 0;
      const isCompleted = pct >= 98;
      const isReading = pct > 0 && !isCompleted;
      const isUnread = pct === 0;

      if (activeTab === "favorites" && !b.favorite) return false;
      if (activeTab === "completed" && !isCompleted) return false;
      if (activeTab === "reading" && !isReading) return false;
      if (activeTab === "unread" && !isUnread) return false;

      if (selectedLang !== "all") {
        const bookLang = b.language || "en";
        if (bookLang !== selectedLang) return false;
      }

      if (category && (b.category || "Other") !== category) return false;
      if (q && !`${b.title} ${b.author}`.toLowerCase().includes(q)) return false;
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "author") return (a.author || "").localeCompare(b.author || "");
      if (sortBy === "progress") {
        const pctA = a.pageCount ? a.lastPage / a.pageCount : 0;
        const pctB = b.pageCount ? b.lastPage / b.pageCount : 0;
        return pctB - pctA;
      }
      return 0; // Default recent order preserved
    });

    return result;
  }, [books, query, activeTab, category, selectedLang, sortBy]);

  const hasMore = filteredAndSorted.length > visible;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (loading || !hasMore) return;
    const target = loadMoreRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible((v) => Math.min(filteredAndSorted.length, v + PAGE_SIZE));
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, visible, filteredAndSorted.length]);

  const handleToggleFavorite = async (book: BookMeta) => {
    const nextFav = !book.favorite;
    setBooks((prev) =>
      prev.map((b) => (b.id === book.id ? { ...b, favorite: nextFav } : b))
    );

    showToast(
      nextFav ? `Added "${book.title}" to favorites` : `Removed "${book.title}" from favorites`,
      nextFav ? "success" : "info"
    );

    await fetch(`/api/books/${book.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorite: nextFav }),
    }).catch(() => {});
  };

  const shelfCounts = useMemo(() => {
    let reading = 0;
    let unread = 0;
    let completed = 0;
    let favorites = 0;
    books.forEach((b) => {
      const pct =
        b.pageCount && b.lastPage > 1
          ? Math.min(100, Math.round((b.lastPage / b.pageCount) * 100))
          : 0;
      const isCompleted = pct >= 98;
      const isReading = pct > 0 && !isCompleted;
      if (isCompleted) completed++;
      else if (isReading) reading++;
      else unread++;
      if (b.favorite) favorites++;
    });
    return {
      all: books.length,
      reading,
      unread,
      completed,
      favorites,
    };
  }, [books]);

  return (
    <main className="mx-auto w-full max-w-[1280px] space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
      {/* Compact Personal Library Menu Banner */}
      <MenuHeroCard
        theme="blue"
        layout="split"
        icon={<BookOpenIcon size={19} />}
        title="Personal Library"
        eyebrow={`${books.length} ${books.length === 1 ? "Book" : "Books"}`}
        description="Browse your reading collection, filter by shelf or language, and study with AI insights."
        rightSlot={
          topContinue ? (
            <div className="glass-menu-inner flex items-center gap-3 rounded-xl p-2.5">
              <BookThumbnailImg
                bookId={topContinue.book.id}
                cover={topContinue.book.cover}
                title={topContinue.book.title}
                className="h-12 w-9 shrink-0 rounded-lg shadow-sm ring-1 ring-white/40 dark:ring-white/15"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-sky-300">
                    Continue Reading
                  </span>
                  <span className="font-label text-[10px] font-bold text-[#1E1B4B] dark:text-white">
                    {topContinue.progress.progressPercentage}%
                  </span>
                </div>
                <h2 className="line-clamp-1 text-xs font-bold text-[#1E1B4B] dark:text-white">
                  {topContinue.book.title}
                </h2>
                <p className="text-[11px] text-[#464555] dark:text-slate-300 truncate">
                  p. {topContinue.progress.currentPage} / {topContinue.progress.totalPages}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  href={`/read/${topContinue.book.id}`}
                  onMouseEnter={() =>
                    prefetchPdf(`/api/books/${topContinue.book.id}/file`)
                  }
                  onTouchStart={() =>
                    prefetchPdf(`/api/books/${topContinue.book.id}/file`)
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1.5 font-label text-[11px] font-semibold text-white shadow-sm transition-all hover:opacity-95 active:scale-95"
                >
                  <BookOpenIcon size={11} /> Read
                </Link>
                <Link
                  href={`/book/${topContinue.book.id}`}
                  className="glass-subtle inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-label text-[11px] font-semibold text-[#1E1B4B] dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/12"
                >
                  <SparklesIcon size={11} className="text-[#F59E0B]" /> AI
                </Link>
              </div>
            </div>
          ) : (
            <div className="glass-menu-inner grid grid-cols-3 gap-2 rounded-xl p-2 text-center">
              <div className="rounded-lg bg-indigo-500/8 dark:bg-white/6 py-1.5 px-2">
                <span className="block text-sm font-extrabold text-[#1E1B4B] dark:text-white">
                  {shelfCounts.reading}
                </span>
                <span className="font-label text-[10px] font-semibold text-[#464555] dark:text-slate-300">
                  Reading
                </span>
              </div>
              <div className="rounded-lg bg-emerald-500/8 dark:bg-white/6 py-1.5 px-2">
                <span className="block text-sm font-extrabold text-[#1E1B4B] dark:text-white">
                  {shelfCounts.completed}
                </span>
                <span className="font-label text-[10px] font-semibold text-[#464555] dark:text-slate-300">
                  Done
                </span>
              </div>
              <div className="rounded-lg bg-amber-400/12 dark:bg-white/6 py-1.5 px-2">
                <span className="block text-sm font-extrabold text-[#1E1B4B] dark:text-white">
                  {shelfCounts.favorites}
                </span>
                <span className="font-label text-[10px] font-semibold text-[#464555] dark:text-slate-300">
                  Favorites
                </span>
              </div>
            </div>
          )
        }
      />

      {/* Unified Filter Tabs & Search Command Bar */}
      <section className="glass-card rounded-[2rem] p-4 sm:p-5 space-y-3.5">
        {/* Top Row: Shelf Tabs & View Mode Segmented Pill */}
        <div className="glass-divider flex flex-wrap items-center justify-between gap-2.5 border-b pb-3.5">
          <div className="flex items-center gap-1.5 overflow-x-auto [ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0 flex-1">
            {(
              ["all", "reading", "unread", "completed", "favorites"] as ShelfTab[]
            ).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTab(t)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-all ${
                  activeTab === t
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]"
                    : "text-[#464555] hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                <span>{TAB_LABELS[t]}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    activeTab === t
                      ? "bg-white/20 text-white"
                      : "bg-indigo-500/10 text-[#4F46E5] dark:bg-white/10 dark:text-slate-300"
                  }`}
                >
                  {shelfCounts[t]}
                </span>
              </button>
            ))}
          </div>

          {/* Segmented View Switcher (Grid / List) */}
          <div className="glass-subtle flex items-center rounded-full p-1 shrink-0">
            <button
              type="button"
              onClick={() => setView("grid")}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-semibold transition-all ${
                view === "grid"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:text-white"
              }`}
              title="Grid View"
            >
              <GridIcon size={14} />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-semibold transition-all ${
                view === "list"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:text-white"
              }`}
              title="List View"
            >
              <ListIcon size={14} />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>

        {/* Middle Row: Search Input & Inline Filter Dropdowns */}
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <SearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search books, authors, or topics..."
            />
          </div>

          <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
            <div className="w-full md:w-44">
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">All Categories</option>
                {categoriesList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>

            <div className="w-full md:w-48">
              <Select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
              >
                <option value="recent">Recently Added</option>
                <option value="progress">Highest Progress</option>
                <option value="title">Title (A-Z)</option>
                <option value="author">Author Name</option>
              </Select>
            </div>
          </div>
        </div>

        {/* Bottom Row: Language Filter Chips */}
        <div className="glass-divider flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-label text-[11px] font-semibold text-[#777587] dark:text-slate-400 mr-1">
              Language:
            </span>
            <button
              type="button"
              onClick={() => setSelectedLang("all")}
              className={`rounded-full px-3 py-1 font-label text-xs font-semibold transition-all ${
                selectedLang === "all"
                  ? "bg-[#1E1B4B] text-white shadow-xs dark:bg-white dark:text-[#1E1B4B]"
                  : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-300 dark:hover:bg-white/15"
              }`}
            >
              All ({languageCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelectedLang("en")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-semibold transition-all ${
                selectedLang === "en"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-xs"
                  : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-300 dark:hover:bg-white/15"
              }`}
            >
              <span>🇬🇧</span>
              <span>English ({languageCounts.en})</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedLang("km")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-semibold transition-all ${
                selectedLang === "km"
                  ? "bg-emerald-600 text-white shadow-xs shadow-emerald-500/25"
                  : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-300 dark:hover:bg-white/15"
              }`}
            >
              <span>🇰🇭</span>
              <span>ភាសាខ្មែរ / Khmer ({languageCounts.km})</span>
            </button>
          </div>

          <span className="font-label text-[11px] font-semibold text-[#777587] dark:text-slate-400">
            Showing {filteredAndSorted.length} matching{" "}
            {filteredAndSorted.length === 1 ? "book" : "books"}
          </span>
        </div>
      </section>

      {/* Book Grid / List */}
      {loading ? (
        <BookSkeletonGrid count={12} view={view} />
      ) : filteredAndSorted.length === 0 ? (
        <div className="glass-card rounded-[2rem] p-12 text-center text-xs text-[#464555] dark:text-slate-300">
          No books found matching your current filter criteria.
        </div>
      ) : (
        <div
          className={
            view === "grid"
              ? "grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 sm:gap-4"
              : "space-y-3"
          }
        >
          {filteredAndSorted.slice(0, visible).map((book, idx) => (
            <BookCard
              key={book.id}
              book={book}
              view={view}
              index={idx}
              onToggleFavorite={handleToggleFavorite}
              onEdit={(b) => setEditing(b)}
            />
          ))}
        </div>
      )}

      {/* Auto-load Infinite Scroll Sentinel */}
      {!loading && hasMore && (
        <div ref={loadMoreRef} className="flex items-center justify-center pt-4">
          <div className="glass-subtle inline-flex items-center gap-2.5 rounded-full px-4 py-2 font-label text-xs font-semibold text-[#464555] dark:text-slate-300">
            <Spinner size="sm" />
            <span>
              Showing {Math.min(visible, filteredAndSorted.length)} of {filteredAndSorted.length} books…
            </span>
          </div>
        </div>
      )}

      {editing && (
        <BookDetailModal
          book={editing}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            await fetch(`/api/books/${editing.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(patch),
            });
            setEditing(null);
            window.location.reload();
          }}
          onDelete={async () => {
            await fetch(`/api/books/${editing.id}`, { method: "DELETE" });
            setEditing(null);
            window.location.reload();
          }}
        />
      )}
    </main>
  );
}
