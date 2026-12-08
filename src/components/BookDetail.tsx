"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { pdfjs } from "@/lib/pdf";
import { BookMeta } from "@/lib/types";
import { BookmarkData, HighlightData, NoteData } from "@/lib/readingService";
import { prefetchPdf } from "@/lib/pdfCache";
import Header from "./Header";
import BookCard from "./BookCard";
import AuthPromptModal from "./AuthPromptModal";
import AddToGroupModal from "./groups/AddToGroupModal";
import { buttonClass, Spinner } from "./ui";
import { useToast } from "./ui/Toast";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  DownloadIcon,
  BookmarkIcon,
  ShareIcon,
  ClockIcon,
  FileTextIcon,
  LayersIcon,
  StarIcon,
  TagIcon,
  CheckIcon,
  UsersIcon,
} from "./ui/icons";

function formatBytes(bytes: number): string {
  if (!bytes) return "—";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function estimateReadingTime(pagesLeft: number): string {
  if (pagesLeft <= 0) return "Completed";
  const mins = Math.ceil(pagesLeft * 2.2);
  if (mins < 60) return `~${mins} mins left`;
  const hrs = (mins / 60).toFixed(1);
  return `~${hrs} hrs left`;
}

const authorLabel = (a: string) =>
  a && a.trim() && a.trim().toLowerCase() !== "unknown" ? a : null;

export default function BookDetail({ id }: { id: string }) {
  const { status } = useSession();
  const isOwner = status === "authenticated";
  const apiBase = isOwner ? "/api/books" : "/api/public/books";
  const { showToast } = useToast();

  const [books, setBooks] = useState<BookMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverFailed, setCoverFailed] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isAddToGroupOpen, setIsAddToGroupOpen] = useState(false);

  // Saved Items for this book
  const [notes, setNotes] = useState<NoteData[]>([]);
  const [highlights, setHighlights] = useState<HighlightData[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkData[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    fetch(apiBase)
      .then((r) => r.json())
      .then((d) => setBooks((d.books as BookMeta[]) ?? []))
      .catch(() => setBooks([]))
      .finally(() => setLoading(false));
  }, [apiBase, status]);

  const book = useMemo(() => books.find((b) => b.id === id), [books, id]);

  useEffect(() => {
    if (book && book.title && typeof window !== "undefined") {
      const timer = setTimeout(() => setIsFavorite(Boolean(book.favorite)), 0);
      const url = new URL(window.location.href);
      if (url.searchParams.get("title") !== book.title) {
        url.searchParams.set("title", book.title);
        window.history.replaceState(null, "", url.toString());
      }
      return () => clearTimeout(timer);
    }
  }, [book]);

  // AUTO-FETCH Page Count & File Size if missing or 0
  useEffect(() => {
    if (!book) return;

    // 1. Fetch file size via HEAD request if missing/0
    if (!book.sizeBytes || book.sizeBytes === 0) {
      fetch(`${apiBase}/${book.id}/file`, { method: "HEAD" })
        .then((res) => {
          const len = res.headers.get("Content-Length");
          if (len) {
            const size = parseInt(len, 10);
            if (size > 0) {
              setBooks((prev) =>
                prev.map((b) => (b.id === book.id ? { ...b, sizeBytes: size } : b))
              );
            }
          }
        })
        .catch(() => {});
    }

    // 2. Fetch page count via pdf.js if missing/0
    if (!book.pageCount || book.pageCount === 0) {
      const fileUrl = `${apiBase}/${book.id}/file`;
      pdfjs
        .getDocument({ url: fileUrl })
        .promise.then((pdfDoc) => {
          const count = pdfDoc.numPages;
          if (count > 0) {
            setBooks((prev) =>
              prev.map((b) => (b.id === book.id ? { ...b, pageCount: count } : b))
            );
            if (isOwner) {
              fetch(`/api/books/${book.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pageCount: count }),
              }).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  }, [book, apiBase, isOwner]);

  // Fetch Notes, Highlights, and Bookmarks for this book if authenticated
  useEffect(() => {
    if (!id || !isOwner) return;
    const timer = setTimeout(() => setLoadingSaved(true), 0);
    Promise.all([
      fetch(`/api/reading/notes?bookId=${id}`).then((r) => (r.ok ? r.json() : [])),
      fetch(`/api/reading/highlights?bookId=${id}`).then((r) => (r.ok ? r.json() : [])),
      fetch(`/api/reading/bookmarks?bookId=${id}`).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([nData, hData, bData]) => {
        setNotes(Array.isArray(nData) ? nData : []);
        setHighlights(Array.isArray(hData) ? hData : []);
        setBookmarks(Array.isArray(bData) ? bData : []);
      })
      .catch(() => {})
      .finally(() => setLoadingSaved(false));
  }, [id, isOwner]);

  const related = useMemo(() => {
    if (!book) return [];
    return books
      .filter((b) => b.id !== book.id)
      .map((b) => {
        const sharedTags = b.tags.filter((t) => book.tags.includes(t)).length;
        const sameCategory =
          b.category && book.category && b.category === book.category ? 1 : 0;
        return { b, score: sharedTags * 2 + sameCategory };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.b);
  }, [books, book]);

  const pct =
    book && book.pageCount && book.lastPage > 1
      ? Math.min(100, Math.round((book.lastPage / book.pageCount) * 100))
      : 0;

  const pagesRemaining = book ? Math.max(0, (book.pageCount || 0) - (book.lastPage || 1)) : 0;
  const readTimeEst = estimateReadingTime(pagesRemaining);

  const coverSrc = book ? book.cover ?? `${apiBase}/${book.id}/thumb` : null;
  const downloadHref = book
    ? `${apiBase}/${book.id}/file?download=1&name=${encodeURIComponent(book.title)}`
    : "#";

  const handleShare = () => {
    if (typeof window !== "undefined" && book) {
      const shareUrl = `${window.location.origin}/book/${book.id}?title=${encodeURIComponent(book.title)}`;
      navigator.clipboard.writeText(shareUrl);
      showToast(`Copied share link for "${book.title}"!`, "success");
    }
  };

  const toggleFavorite = async () => {
    if (!isOwner) {
      setShowAuthModal(true);
      return;
    }
    if (!book) return;
    const nextFav = !isFavorite;
    setIsFavorite(nextFav);
    try {
      await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorite: nextFav }),
      });
      showToast(nextFav ? "Added to Favorites" : "Removed from Favorites", "info");
    } catch {
      setIsFavorite(!nextFav);
    }
  };

  return (
    <div className="min-h-screen text-[#1E1B4B] transition-colors dark:text-[#f3eeff]">
      <Header />

      <main className="mx-auto max-w-[1280px] px-5 sm:px-6 lg:px-8 py-5 pb-32 sm:pb-24 md:pl-24">
        {/* Navigation Breadcrumb */}
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/"
            className="glass-card glass-card-hover inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-100"
          >
            <ArrowLeftIcon size={14} />
            Library
          </Link>

          {book && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleShare}
                className="glass-card glass-card-hover inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-xs font-semibold text-[#464555] hover:text-[#4F46E5] dark:text-slate-200"
                title="Share link"
              >
                <ShareIcon size={14} />
                <span className="hidden sm:inline">Share</span>
              </button>

              <button
                onClick={toggleFavorite}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-all ${
                  isFavorite
                    ? "border border-amber-400/50 bg-amber-400/18 text-[#684000] backdrop-blur-md dark:border-amber-300/35 dark:bg-amber-400/15 dark:text-amber-300"
                    : "glass-card glass-card-hover text-[#464555] hover:text-[#F59E0B] dark:text-slate-200"
                }`}
              >
                <StarIcon size={14} filled={isFavorite} />
                <span className="hidden sm:inline">
                  {isFavorite ? "Favorited" : "Favorite"}
                </span>
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <Spinner size="md" />
            <p className="font-label text-xs font-semibold text-[#777587] animate-pulse">Loading book details...</p>
          </div>
        ) : !book ? (
          <div className="glass-card flex flex-col items-center justify-center rounded-[2rem] p-12 text-center">
            <BookOpenIcon size={40} className="text-[#777587] dark:text-slate-500" />
            <h2 className="mt-3 text-base font-extrabold text-[#1E1B4B] dark:text-white">
              Book Not Found
            </h2>
            <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 max-w-sm">
              The requested book was not found in your library or might have been removed.
            </p>
            <Link
              href="/"
              className={`mt-4 ${buttonClass({ variant: "primary", size: "sm" })}`}
            >
              Return to Library
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Hero Card Workspace */}
            <div className="glass-card relative overflow-hidden rounded-[2rem] p-5 sm:p-7">
              <div className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full bg-indigo-500/12 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-20 -right-20 h-56 w-56 rounded-full bg-violet-500/12 blur-2xl" />

              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start">
                {/* Cover Image */}
                <div className="group relative mx-auto w-32 shrink-0 sm:mx-0 sm:w-36">
                  <div className="relative overflow-hidden rounded-2xl border border-white/60 bg-white/40 shadow-md transition-transform duration-300 group-hover:scale-[1.02] dark:border-white/15 dark:bg-white/5">
                    {coverSrc && !coverFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={coverSrc}
                        alt={book.title}
                        onError={() => setCoverFailed(true)}
                        className="aspect-[3/4] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[3/4] w-full flex-col items-center justify-center bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#7C3AED] p-3 text-center text-white shadow-inner">
                        <BookOpenIcon size={24} className="mb-1 text-white/80" />
                        <span className="line-clamp-3 text-[11px] font-bold leading-snug">
                          {book.title}
                        </span>
                      </div>
                    )}

                    {/* Badge Overlay */}
                    <div className="absolute top-2 right-2">
                      {pct >= 100 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-0.5 font-label text-[9px] font-semibold text-white shadow backdrop-blur-md">
                          <CheckIcon size={10} /> Done
                        </span>
                      ) : pct > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5]/90 px-2.5 py-0.5 font-label text-[9px] font-semibold text-white shadow backdrop-blur-md">
                          {pct}%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#1E1B4B]/80 px-2.5 py-0.5 font-label text-[9px] font-semibold text-white shadow backdrop-blur-md">
                          New
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  {pct > 0 && (
                    <div className="mt-2.5 space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-500/15 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#F59E0B] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between font-label text-[10px] font-semibold text-[#464555] dark:text-slate-300">
                        <span>p. {book.lastPage} of {book.pageCount || "—"}</span>
                        <span>{pct}%</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Book Details */}
                <div className="flex-1 space-y-3 min-w-0">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {book.language === "km" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-label text-[11px] font-semibold text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
                          🇰🇭 Khmer / ភាសាខ្មែរ
                        </span>
                      ) : (
                        <span className="glass-subtle inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold text-[#1E1B4B] dark:text-slate-200">
                          🇬🇧 English
                        </span>
                      )}
                      {book.category && book.category !== "Other" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-0.5 font-label text-[11px] font-semibold text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff]">
                          <TagIcon size={11} />
                          {book.category}
                        </span>
                      )}
                      {book.favorite && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/18 px-2.5 py-0.5 font-label text-[11px] font-semibold text-[#684000] dark:text-amber-300">
                          <StarIcon size={11} filled /> Favorite
                        </span>
                      )}
                    </div>

                    <h1 className="text-[24px] leading-[30px] sm:text-[32px] sm:leading-[40px] font-extrabold tracking-[-0.02em] text-[#1E1B4B] dark:text-white">
                      {book.title}
                    </h1>

                    {authorLabel(book.author) && (
                      <p className="text-xs sm:text-sm font-medium text-[#464555] dark:text-slate-300">
                        By <span className="font-bold text-[#1E1B4B] dark:text-white">{book.author}</span>
                      </p>
                    )}
                  </div>

                  {/* Tags */}
                  {book.tags && book.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {book.tags.map((t) => (
                        <span
                          key={t}
                          className="glass-subtle rounded-full px-2.5 py-0.5 font-label text-[10px] font-medium text-[#464555] dark:text-slate-300"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Action Buttons Hub */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
                    <Link
                      href={`/read/${book.id}`}
                      onMouseEnter={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
                      onTouchStart={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
                      className={buttonClass({ variant: "primary", size: "md" })}
                    >
                      <BookOpenIcon size={15} />
                      {pct > 0 ? `Continue Reading (p. ${book.lastPage})` : "Start Reading"}
                    </Link>

                    <a
                      href={downloadHref}
                      className={buttonClass({ variant: "secondary", size: "md" })}
                      title="Download PDF"
                    >
                      <DownloadIcon size={15} />
                      <span>Download PDF</span>
                    </a>

                    <Link
                      href={`/flashcards?bookId=${book.id}`}
                      className={buttonClass({ variant: "secondary", size: "md" })}
                      title="Study or generate flashcards for this book"
                    >
                      <LayersIcon size={15} className="text-[#7C3AED] dark:text-[#d2bbff]" />
                      <span>Study Flashcards</span>
                    </Link>

                    <button
                      onClick={() => {
                        if (!isOwner) {
                          setShowAuthModal(true);
                        } else {
                          setIsAddToGroupOpen(true);
                        }
                      }}
                      className={buttonClass({ variant: "secondary", size: "md" })}
                      title="Add this book to a Reading Group"
                    >
                      <UsersIcon size={15} className="text-[#4F46E5] dark:text-[#c3c0ff]" />
                      <span>Add to Reading Group</span>
                    </button>
                  </div>
                </div>
              </div>
              {/* Stats Widgets Grid */}
              <div className="glass-divider mt-5 grid grid-cols-2 gap-2.5 border-t pt-4 sm:grid-cols-4 sm:gap-3">
                <div className="glass-subtle rounded-2xl p-3">
                  <div className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    <BookOpenIcon size={13} className="text-[#4F46E5]" />
                    <span>Page Size</span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#1E1B4B] dark:text-white">
                    {book.pageCount ? `${book.pageCount} pages` : <span className="animate-pulse text-[#4F46E5]">Detecting...</span>}
                  </p>
                </div>

                <div className="glass-subtle rounded-2xl p-3">
                  <div className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    <ClockIcon size={13} className="text-[#7C3AED]" />
                    <span>Est. Time</span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#1E1B4B] dark:text-white">
                    {readTimeEst}
                  </p>
                </div>

                <div className="glass-subtle rounded-2xl p-3">
                  <div className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    <FileTextIcon size={13} className="text-[#4F46E5]" />
                    <span>File Size</span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#1E1B4B] dark:text-white">
                    {book.sizeBytes ? formatBytes(book.sizeBytes) : <span className="animate-pulse text-[#7C3AED]">Calculating...</span>}
                  </p>
                </div>

                <div className="glass-subtle rounded-2xl p-3">
                  <div className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                    <TagIcon size={13} className="text-[#F59E0B]" />
                    <span>Added</span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#1E1B4B] dark:text-white">
                    {formatDate(book.addedAt)}
                  </p>
                </div>
              </div>
            </div>

            {/* Clean Details Section: Recommended Books & Saved Annotations */}
            <div className="space-y-5">
              {/* Recommended & Related Books */}
              {related.length > 0 && (
                <div className="glass-card rounded-[2rem] p-5 sm:p-6">
                  <h3 className="mb-3.5 text-base font-bold text-[#1E1B4B] dark:text-white">
                    Recommended & Related Books
                  </h3>
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-6">
                    {related.map((r, i) => (
                      <BookCard
                        key={r.id}
                        book={r}
                        view="grid"
                        index={i}
                        readOnly={!isOwner}
                        onToggleFavorite={() => {}}
                        onEdit={() => {}}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Saved Notes & Bookmarks Summary Card (if any exist) */}
              {isOwner && (notes.length > 0 || bookmarks.length > 0 || highlights.length > 0) && (
                <div className="glass-card rounded-[2rem] p-5 sm:p-6 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                      Your Saved Annotations & Bookmarks
                    </h3>
                    <Link
                      href={`/read/${book.id}`}
                      onMouseEnter={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
                      onTouchStart={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
                      className="font-label text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
                    >
                      Open in Reader →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                    <div className="glass-subtle rounded-2xl p-3.5">
                      <span className="text-[#464555] dark:text-slate-300">Notes:</span>
                      <span className="font-bold ml-1.5 text-[#1E1B4B] dark:text-white">{notes.length}</span>
                    </div>
                    <div className="glass-subtle rounded-2xl p-3.5">
                      <span className="text-[#464555] dark:text-slate-300">Highlights:</span>
                      <span className="font-bold ml-1.5 text-[#1E1B4B] dark:text-white">{highlights.length}</span>
                    </div>
                    <div className="glass-subtle rounded-2xl p-3.5">
                      <span className="text-[#464555] dark:text-slate-300">Bookmarks:</span>
                      <span className="font-bold ml-1.5 text-[#1E1B4B] dark:text-white">{bookmarks.length}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Auth Prompt Modal */}
      {showAuthModal && <AuthPromptModal onClose={() => setShowAuthModal(false)} />}

      {/* Add To Reading Group Modal */}
      {book && (
        <AddToGroupModal
          isOpen={isAddToGroupOpen}
          bookId={book.id}
          bookTitle={book.title}
          onClose={() => setIsAddToGroupOpen(false)}
          onSuccess={() => {
            showToast("Book added to Reading Group!", "success");
          }}
        />
      )}
    </div>
  );
}
