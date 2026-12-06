"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookMeta } from "@/lib/types";
import BookCard from "./BookCard";
import { BookSkeletonGrid, Spinner } from "./ui";
import {
  BookOpenIcon,
  GridIcon,
  ListIcon,
  SparklesIcon,
  SearchIcon,
  XIcon,
  TagIcon,
} from "./ui/icons";

type LanguageFilter = "all" | "en" | "km";

const PAGE_SIZE = 12;

export default function PublicLibrary() {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [selectedLang, setSelectedLang] = useState<LanguageFilter>("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    fetch("/api/public/books")
      .then((r) => r.json())
      .then((d) => setBooks(d.books ?? []))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
  }, []);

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (selectedLang !== "all") {
        const bookLang = b.language || "en";
        if (bookLang !== selectedLang) return false;
      }
      if (category && (b.category || "Other") !== category) return false;
      if (q && !`${b.title} ${b.author}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [books, query, category, selectedLang]);

  // Reset visible count when filters change
  const [prevFilter, setPrevFilter] = useState({ query, category, selectedLang });
  if (prevFilter.query !== query || prevFilter.category !== category || prevFilter.selectedLang !== selectedLang) {
    setPrevFilter({ query, category, selectedLang });
    setVisible(PAGE_SIZE);
  }

  const hasMore = filtered.length > visible;
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (loading || !hasMore) return;
    const target = loadMoreRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible((v) => Math.min(filtered.length, v + PAGE_SIZE));
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loading, visible, filtered.length]);

  return (
    <main className="mx-auto w-full max-w-[1280px] space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
      {/* Creative Hero Banner */}
      <div className="glass-hero relative overflow-hidden rounded-[2rem] p-5 sm:p-7 text-white">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/16 px-3 py-1 font-label text-xs font-semibold backdrop-blur-md">
              <SparklesIcon size={12} className="text-[#F59E0B]" />
              <span>Public eBook Collection</span>
            </div>
            <h1 className="mt-2 text-[26px] leading-[32px] sm:text-[34px] sm:leading-[42px] font-extrabold tracking-[-0.02em] text-white">
              Explore eBookMine Library
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[#e2dfff] line-clamp-1 sm:line-clamp-none">
              Discover curated eBooks, interactive RAG AI study notes, and personal reading progress trackers.
            </p>
          </div>

          <div className="glass-hero-inner flex shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2.5">
            <span className="text-lg">📚</span>
            <div>
              <span className="block text-sm font-extrabold text-white">{books.length} eBooks</span>
              <span className="block font-label text-[10px] text-[#e2dfff] font-medium">Available in eBookMine</span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Command & Filter Control Bar */}
      <div className="glass-card rounded-[2rem] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <SearchIcon
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777587] dark:text-slate-400"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search books by title, author, or keyword..."
              className="glass-input w-full rounded-2xl py-2 pl-10 pr-8 text-xs font-medium outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777587] hover:text-[#1E1B4B] dark:hover:text-white"
              >
                <XIcon size={13} />
              </button>
            )}
          </div>

          {/* Category Dropdown & View Mode Switcher */}
          <div className="flex items-center gap-2">
            <div className="w-36 sm:w-44 shrink-0">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input w-full cursor-pointer rounded-2xl py-2 px-3 font-label text-xs font-semibold outline-none"
              >
                <option value="">All Categories ({books.length})</option>
                {categoriesList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Segmented View Toggle */}
            <div className="glass-subtle flex shrink-0 items-center rounded-full p-1">
              <button
                type="button"
                onClick={() => setView("grid")}
                title="Grid View"
                className={`flex h-7 w-8 items-center justify-center rounded-full transition-all ${
                  view === "grid"
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                    : "text-[#464555] hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <GridIcon size={14} />
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                title="List View"
                className={`flex h-7 w-8 items-center justify-center rounded-full transition-all ${
                  view === "list"
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                    : "text-[#464555] hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                <ListIcon size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Filter Tag Chips (Language & Categories) */}
        <div className="glass-divider space-y-2 border-t pt-2.5">
          {/* Language Selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-label text-[11px] font-semibold text-[#777587] dark:text-slate-400 mr-1 flex items-center gap-1">
              🌐 Lang:
            </span>
            <button
              onClick={() => setSelectedLang("all")}
              className={`rounded-full px-3 py-1 font-label text-[11px] font-semibold transition-all ${
                selectedLang === "all"
                  ? "bg-[#1E1B4B] text-white shadow-sm dark:bg-white dark:text-[#1E1B4B]"
                  : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
              }`}
            >
              All ({languageCounts.all})
            </button>
            <button
              onClick={() => setSelectedLang("en")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-label text-[11px] font-semibold transition-all ${
                selectedLang === "en"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
              }`}
            >
              <span>🇬🇧</span> English ({languageCounts.en})
            </button>
            <button
              onClick={() => setSelectedLang("km")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-label text-[11px] font-semibold transition-all ${
                selectedLang === "km"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
              }`}
            >
              <span>🇰🇭</span> ភាសាខ្មែរ ({languageCounts.km})
            </button>
          </div>

          {/* Category Chips */}
          {categoriesList.length > 0 && (
            <div className="glass-divider flex flex-wrap items-center gap-1.5 border-t pt-2">
              <span className="font-label text-[11px] font-semibold text-[#777587] dark:text-slate-400 mr-1 flex items-center gap-1">
                <TagIcon size={12} />
                Category:
              </span>
              <button
                onClick={() => setCategory("")}
                className={`rounded-full px-3 py-1 font-label text-[11px] font-semibold transition-all ${
                  category === ""
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                    : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
                }`}
              >
                All
              </button>
              {categoriesList.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c === category ? "" : c)}
                  className={`rounded-full px-3 py-1 font-label text-[11px] font-semibold transition-all ${
                    category === c
                      ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                      : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Grid View vs List View */}
      {loading ? (
        <BookSkeletonGrid count={12} view={view} />
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-[2rem] p-12 text-center text-xs text-[#464555] dark:text-slate-300">
          <BookOpenIcon size={32} className="mx-auto text-[#777587] mb-2" />
          <p className="font-bold text-[#1E1B4B] dark:text-white">No matching books found</p>
          <p className="mt-1">Try adjusting your search query or category filter.</p>
        </div>
      ) : (
        <div
          className={
            view === "grid"
              ? "grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 sm:gap-4"
              : "space-y-3"
          }
        >
          {filtered.slice(0, visible).map((book, idx) => (
            <BookCard
              key={book.id}
              book={book}
              view={view}
              index={idx}
              readOnly
              onToggleFavorite={() => {}}
              onEdit={() => {}}
            />
          ))}
        </div>
      )}

      {/* Auto-load Infinite Scroll Sentinel */}
      {!loading && hasMore && (
        <div ref={loadMoreRef} className="flex items-center justify-center pt-6">
          <div className="glass-subtle inline-flex items-center gap-2.5 rounded-full px-4 py-2 font-label text-xs font-semibold text-[#464555] dark:text-slate-300">
            <Spinner size="sm" />
            <span>
              Showing {Math.min(visible, filtered.length)} of {filtered.length} books…
            </span>
          </div>
        </div>
      )}
    </main>
  );
}
