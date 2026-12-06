"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookMeta } from "@/lib/types";
import { prefetchPdf } from "@/lib/pdfCache";
import { buttonClass, Chip } from "./ui";
import {
  BookOpenIcon,
  CheckIcon,
  DownloadIcon,
  StarIcon,
  SparklesIcon,
} from "./ui/icons";

function progressPct(book: BookMeta) {
  if (!book.pageCount || book.lastPage <= 1) return 0;
  return Math.min(100, Math.round((book.lastPage / book.pageCount) * 100));
}

const authorLabel = (a: string) =>
  a && a.trim() && a.trim().toLowerCase() !== "unknown" ? a : null;

export default function BookCard({
  book,
  view,
  onToggleFavorite,
  onEdit,
  selectable = false,
  selected = false,
  onToggleSelect,
  onVisible,
  readOnly = false,
  index,
}: {
  book: BookMeta;
  view: "grid" | "list";
  onToggleFavorite: (book: BookMeta) => void;
  onEdit: (book: BookMeta) => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (book: BookMeta) => void;
  onVisible?: (book: BookMeta) => void;
  readOnly?: boolean;
  index?: number;
}) {
  const pct = progressPct(book);
  const isCompleted = pct >= 98;
  const isReading = pct > 0 && !isCompleted;
  const isUnread = pct === 0;
  const [showMenu, setShowMenu] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!onVisible || !rootRef.current) return;
    const el = rootRef.current;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onVisible(book);
          obs.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [book, onVisible]);

  const staggerClass = index === undefined ? "" : "stagger-item";
  const staggerStyle =
    index === undefined
      ? undefined
      : ({ "--i": Math.min(index, 12) } as React.CSSProperties);

  const wrapProps = selectable
    ? {
        onClick: (e: React.MouseEvent) => {
          e.preventDefault();
          onToggleSelect?.(book);
        },
        href: undefined as any,
      }
    : {};

  const apiBase = readOnly ? "/api/public/books" : "/api/books";
  const downloadHref = `${apiBase}/${book.id}/file?download=1&name=${encodeURIComponent(book.title)}`;

  if (view === "list") {
    return (
      <div
        ref={rootRef}
        style={staggerStyle}
        className={`${staggerClass} glass-card glass-card-hover group relative flex items-center gap-3 sm:gap-4 rounded-[2rem] p-3.5 ${
          selected ? "ring-2 ring-[#4F46E5]" : ""
        }`}
      >
        <Link href={`/book/${book.id}`} className="shrink-0 overflow-hidden rounded-2xl" {...wrapProps}>
          <Cover
            book={book}
            apiBase={apiBase}
            className="h-20 w-14 transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 pr-2">
            <div className="flex items-center gap-2">
              <Link href={`/book/${book.id}`} className="min-w-0 flex-1" {...wrapProps}>
                <h3 className="line-clamp-2 text-xs sm:text-sm font-bold text-[#1E1B4B] transition-colors group-hover:text-[#4F46E5] dark:text-white dark:group-hover:text-[#c3c0ff]">
                  {book.title}
                </h3>
              </Link>
              {isCompleted && (
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-label text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
                  <CheckIcon size={10} /> Completed
                </span>
              )}
            </div>
            {authorLabel(book.author) && (
              <p className="truncate text-[11px] sm:text-xs text-[#464555] dark:text-slate-300 mt-0.5">
                {book.author}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {book.language === "km" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-label text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
                  🇰🇭 Khmer
                </span>
              )}
              {book.category && book.category !== "Other" && (
                <Chip tone="neutral">{book.category}</Chip>
              )}
              {isReading && (
                <span className="font-label text-[10px] sm:text-[11px] font-semibold text-[#4F46E5] dark:text-[#c3c0ff]">
                  Page {book.lastPage} / {book.pageCount || "—"} ({pct}%)
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pt-1 sm:pt-0">
            <Link
              href={`/read/${book.id}`}
              onMouseEnter={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
              onTouchStart={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
              className={`whitespace-nowrap ${buttonClass({ variant: isReading ? "primary" : "secondary", size: "sm" })}`}
            >
              <BookOpenIcon size={14} />
              {isCompleted ? "Read Again" : isReading ? "Continue" : "Start Reading"}
            </Link>

            {!readOnly && (
              <button
                onClick={() => onToggleFavorite(book)}
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110 ${
                  book.favorite ? "text-[#F59E0B]" : "text-[#777587] hover:text-[#F59E0B]"
                }`}
              >
                <StarIcon size={16} filled={book.favorite} />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      style={staggerStyle}
      className={`${staggerClass} glass-card glass-card-hover group relative flex flex-col overflow-hidden rounded-[1.5rem] ${
        selected ? "ring-2 ring-[#4F46E5]" : ""
      }`}
    >
      <Link
        href={`/book/${book.id}`}
        onMouseEnter={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
        onTouchStart={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
        className="relative block overflow-hidden"
        {...wrapProps}
      >
        <Cover
          book={book}
          apiBase={apiBase}
          className="aspect-[3/4] w-full transition-transform duration-300 ease-out group-hover:scale-[1.05]"
        />

        {/* State Badges */}
        {isCompleted && (
          <div className="absolute left-2 top-2 rounded-full bg-emerald-600/90 px-2.5 py-0.5 font-label text-[9px] font-semibold text-white shadow-xs backdrop-blur-md flex items-center gap-1">
            <CheckIcon size={10} /> Completed
          </div>
        )}

        {pct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-[#181445]/25 backdrop-blur-sm">
            <div
              className="h-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </Link>

      {!readOnly && (
        <button
          onClick={(e) => {
            e.preventDefault();
            onToggleFavorite(book);
          }}
          className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border border-white/60 bg-white/75 shadow-sm backdrop-blur-md transition-transform hover:scale-110 dark:border-white/15 dark:bg-[#181445]/75 ${
            book.favorite ? "text-[#F59E0B]" : "text-[#777587] hover:text-[#F59E0B] dark:text-slate-300"
          }`}
        >
          <StarIcon size={13} filled={book.favorite} />
        </button>
      )}

      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <Link href={`/book/${book.id}`} {...wrapProps}>
          <h3 className="line-clamp-1 text-xs font-bold text-[#1E1B4B] transition-colors group-hover:text-[#4F46E5] dark:text-white dark:group-hover:text-[#c3c0ff] break-words">
            {book.title}
          </h3>
        </Link>
        {authorLabel(book.author) && (
          <p className="mt-0.5 truncate text-[10px] text-[#464555] dark:text-slate-300">
            {book.author}
          </p>
        )}

        <div className="mt-1.5 flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 flex-wrap min-w-0">
            {book.language === "km" && (
              <span className="shrink-0 inline-flex items-center rounded-full bg-emerald-500/12 px-1.5 py-0.2 font-label text-[9px] font-semibold text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
                🇰🇭 KM
              </span>
            )}
            {book.category && book.category !== "Other" ? (
              <Chip tone="neutral">{book.category}</Chip>
            ) : null}
          </div>

          {isReading && (
            <span className="font-label text-[10px] font-semibold tabular-nums text-[#4F46E5] dark:text-[#c3c0ff] shrink-0">
              {pct}%
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-1 pt-2.5">
          <Link
            href={`/read/${book.id}`}
            onMouseEnter={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
            onTouchStart={() => prefetchPdf(`${apiBase}/${book.id}/file`)}
            className={`flex w-full items-center justify-center gap-1 rounded-full px-3 py-1.5 font-label text-[11px] font-semibold transition-all active:scale-[0.98] ${
              isReading
                ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] hover:shadow-md"
                : "glass-subtle text-[#1E1B4B] hover:bg-white/85 hover:text-[#4F46E5] dark:text-slate-200 dark:hover:bg-white/15 dark:hover:text-white"
            }`}
          >
            <BookOpenIcon size={12} className="shrink-0" />
            <span className="truncate">
              {isCompleted ? "Read Again" : isReading ? "Continue" : "Read"}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function Cover({
  book,
  apiBase,
  className,
}: {
  book: BookMeta;
  apiBase: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const src = book.cover ?? `${apiBase}/${book.id}/thumb`;

  if (!failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-indigo-500/[0.09] via-violet-500/[0.06] to-white/40 dark:from-indigo-400/[0.14] dark:via-violet-400/[0.08] dark:to-white/[0.03] ${className ?? ""}`}
      >
        {!loaded && (
          <div
            aria-hidden="true"
            className="glass-shimmer absolute inset-0"
          />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={book.title}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-brand-100 to-brand-300 p-2 text-center dark:from-brand-950 dark:to-brand-800 ${className ?? ""}`}
    >
      <span className="line-clamp-4 text-xs font-semibold text-brand-900 dark:text-brand-100">
        {book.title}
      </span>
    </div>
  );
}
