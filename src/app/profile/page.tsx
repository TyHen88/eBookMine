"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import Header from "@/components/Header";
import GroupCard from "@/components/groups/GroupCard";
import { BookSkeletonGrid } from "@/components/ui";
import {
  StarIcon,
  BookOpenIcon,
  UsersIcon,
  ClockIcon,
  CheckIcon,
  LogOutIcon,
  UserIcon,
  SparklesIcon,
  CrownIcon,
  TagIcon,
} from "@/components/ui/icons";

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const [profileData, setProfileData] = useState<any>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"favorites" | "in-progress" | "groups">("favorites");

  const fetchProfile = async () => {
    try {
      const [pRes, gRes] = await Promise.all([
        fetch("/api/profile"),
        fetch("/api/groups"),
      ]);

      if (pRes.ok) {
        const pData = await pRes.json();
        setProfileData(pData);
      }

      if (gRes.ok) {
        const gData = await gRes.json();
        setGroups(gData.myGroups || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === "authenticated") {
      fetchProfile();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  const handleToggleFavorite = async (bookId: string, currentFav: boolean) => {
    // Optimistically update
    if (profileData) {
      setProfileData({
        ...profileData,
        favoriteBooks: profileData.favoriteBooks.filter((b: any) => b.id !== bookId),
        stats: {
          ...profileData.stats,
          favoritesCount: Math.max(0, (profileData.stats.favoritesCount || 1) - 1),
        },
      });
    }

    try {
      await fetch(`/api/books/${bookId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorite: !currentFav }),
      });
    } catch {
      fetchProfile();
    }
  };

  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen flex flex-col font-sans">
        <Header />
        <main className="flex-1 max-w-4xl mx-auto px-4 py-20 md:pl-24 text-center">
          <div className="glass-card rounded-[2rem] p-12">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/12 text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff] mx-auto mb-4">
              <UserIcon size={32} />
            </div>
            <h1 className="text-2xl font-extrabold text-[#1E1B4B] dark:text-white">
              Sign In to View Your Profile
            </h1>
            <p className="mt-2 text-sm text-[#464555] dark:text-slate-300 max-w-sm mx-auto">
              Sign in to manage your favorites, view your reading progress, and access your reading groups.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-lg transition-all hover:scale-105"
            >
              Sign In
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const user = profileData?.user || session?.user;
  const stats = profileData?.stats || {
    favoritesCount: 0,
    inProgressCount: 0,
    completedCount: 0,
    groupsCount: 0,
  };
  const favorites = profileData?.favoriteBooks || [];
  const inProgress = profileData?.recentProgresses || [];

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <Header />

      <main className="flex-1 w-full max-w-[1280px] mx-auto space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
        {/* Profile Hero Section */}
        <section className="glass-hero relative overflow-hidden rounded-[2rem] p-5 sm:p-7 text-white">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-[#c3c0ff]/20 blur-3xl" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
            {/* User Info */}
            <div className="flex items-center gap-4">
              {user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt=""
                  className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl object-cover ring-2 ring-white/40 shadow-md"
                />
              ) : (
                <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-white/18 ring-1 ring-white/30 backdrop-blur-md text-white font-extrabold text-xl sm:text-2xl shadow-md">
                  {user?.name?.[0]?.toUpperCase() || "U"}
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                    {user?.name || "Book Reader"}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/16 px-2.5 py-0.5 font-label text-[10px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-md">
                    <CrownIcon size={10} className="text-[#F59E0B]" />
                    {user?.role || "READER"}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#e2dfff] mt-0.5">
                  {user?.email}
                </p>
              </div>
            </div>

            {/* Quick Action */}
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/18 hover:bg-red-500/80 font-label text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-md transition-all active:scale-95"
            >
              <LogOutIcon size={14} />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Stat Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/18 relative z-10">
            <div className="glass-hero-inner rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[#F59E0B] mb-1">
                <StarIcon size={14} filled />
                <span className="font-label text-xs font-semibold text-[#e2dfff]">Favorites</span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-white">
                {stats.favoritesCount || 0}
              </p>
            </div>

            <div className="glass-hero-inner rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[#c3c0ff] mb-1">
                <BookOpenIcon size={14} />
                <span className="font-label text-xs font-semibold text-[#e2dfff]">Reading</span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-white">
                {stats.inProgressCount || 0}
              </p>
            </div>

            <div className="glass-hero-inner rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-emerald-300 mb-1">
                <CheckIcon size={14} />
                <span className="font-label text-xs font-semibold text-[#e2dfff]">Completed</span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-white">
                {stats.completedCount || 0}
              </p>
            </div>

            <div className="glass-hero-inner rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[#d2bbff] mb-1">
                <UsersIcon size={14} />
                <span className="font-label text-xs font-semibold text-[#e2dfff]">Groups</span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-white">
                {groups.length || stats.groupsCount || 0}
              </p>
            </div>
          </div>
        </section>

        {/* Tab Navigation */}
        <div className="glass-card flex items-center justify-between gap-2 rounded-[2rem] p-2.5 overflow-x-auto scrollbar-none">
          <div className="glass-subtle flex items-center gap-1 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setActiveTab("favorites")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "favorites"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] dark:text-slate-300 hover:text-[#1E1B4B] dark:hover:text-white"
              }`}
            >
              <StarIcon size={13} filled={activeTab === "favorites"} />
              <span>Favorites ({favorites.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("in-progress")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "in-progress"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] dark:text-slate-300 hover:text-[#1E1B4B] dark:hover:text-white"
              }`}
            >
              <BookOpenIcon size={13} />
              <span>In Progress ({inProgress.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("groups")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "groups"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] dark:text-slate-300 hover:text-[#1E1B4B] dark:hover:text-white"
              }`}
            >
              <UsersIcon size={13} />
              <span>My Groups ({groups.length})</span>
            </button>
          </div>
          <Link
            href="/library"
            className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 font-label text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
          >
            <span>Explore Library →</span>
          </Link>
        </div>

        {/* Tab Content */}
        {loading ? (
          <BookSkeletonGrid
            count={6}
            view={activeTab === "in-progress" ? "list" : "grid"}
          />
        ) : activeTab === "favorites" ? (
          favorites.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
              {favorites.map((book: any) => (
                <ProfileFavoriteCard
                  key={book.id}
                  book={book}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="glass-card flex flex-col items-center justify-center rounded-[2rem] p-8 sm:p-12 text-center">
              <StarIcon size={32} className="text-[#777587] dark:text-slate-500 mb-2.5" />
              <h3 className="text-sm sm:text-base font-bold text-[#1E1B4B] dark:text-white">
                No Favorite Books Yet
              </h3>
              <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 max-w-sm">
                Star books in your library or book details to quickly access them in your favorites list.
              </p>
              <Link
                href="/library"
                className="mt-4 px-5 py-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5"
              >
                Explore Library
              </Link>
            </div>
          )
        ) : activeTab === "in-progress" ? (
          inProgress.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {inProgress.map((prog: any) => (
                <ProfileProgressCard key={prog.id} prog={prog} />
              ))}
            </div>
          ) : (
            <div className="glass-card flex flex-col items-center justify-center rounded-[2rem] p-8 sm:p-12 text-center">
              <BookOpenIcon size={32} className="text-[#777587] dark:text-slate-500 mb-2.5" />
              <h3 className="text-sm sm:text-base font-bold text-[#1E1B4B] dark:text-white">
                No Active Reading Progress
              </h3>
              <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 max-w-sm">
                Open any book in your library to automatically track your reading progress here.
              </p>
              <Link
                href="/library"
                className="mt-4 px-5 py-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5"
              >
                Start Reading
              </Link>
            </div>
          )
        ) : (
          groups.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {groups.map((group: any) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>
          ) : (
            <div className="glass-card flex flex-col items-center justify-center rounded-[2rem] p-8 sm:p-12 text-center">
              <UsersIcon size={32} className="text-[#777587] dark:text-slate-500 mb-2.5" />
              <h3 className="text-sm sm:text-base font-bold text-[#1E1B4B] dark:text-white">
                Not in Any Groups Yet
              </h3>
              <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 max-w-sm">
                Create a reading group or join one with an invite code to share books and read together.
              </p>
              <Link
                href="/groups"
                className="mt-4 px-5 py-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5"
              >
                Explore Groups
              </Link>
            </div>
          )
        )}
      </main>
    </div>
  );
}

function ProfileFavoriteCard({
  book,
  onToggleFavorite,
}: {
  book: any;
  onToggleFavorite: (id: string, current: boolean) => void;
}) {
  const [failed, setFailed] = useState(false);
  const bookId = book.driveFileId || book.id;
  const src = book.coverUrl || book.cover || `/api/books/${bookId}/thumb`;
  const readUrl = `/read/${bookId}?from=${encodeURIComponent("/profile")}`;

  return (
    <div className="glass-card glass-card-hover group relative flex flex-col overflow-hidden rounded-[1.5rem]">
      {/* Cover */}
      <Link
        href={readUrl}
        className="relative block aspect-[3/4] w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
      >
        {!failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={book.title}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center">
            <BookOpenIcon size={24} className="text-slate-300 dark:text-slate-600 mb-1.5" />
            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 line-clamp-2">
              {book.title}
            </span>
          </div>
        )}

        {/* Favorite Icon Button */}
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite(book.id, true);
          }}
          title="Remove from favorites"
          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-white/90 dark:bg-slate-900/90 text-amber-500 shadow-xs hover:scale-110 transition-transform z-10"
        >
          <StarIcon size={12} filled />
        </button>

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <span className="px-2.5 py-1 rounded-full bg-white text-slate-900 text-[10px] sm:text-xs font-extrabold shadow-sm">
            Read
          </span>
        </div>
      </Link>

      {/* Details */}
      <div className="p-2 sm:p-2.5 flex flex-col flex-1 justify-between">
        <div>
          <Link
            href={`/book/${bookId}`}
            className="block text-[11px] sm:text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-1 hover:text-brand-600 transition-colors"
          >
            {book.title}
          </Link>
          <p className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
            {book.author || "Unknown Author"}
          </p>
        </div>

        <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[9px] sm:text-[10px] text-slate-400">
          <span>{book.pageCount ? `${book.pageCount} pgs` : "PDF"}</span>
          <Link href={readUrl} className="font-bold text-brand-600 hover:underline">
            Read →
          </Link>
        </div>
      </div>
    </div>
  );
}

function ProfileProgressCard({ prog }: { prog: any }) {
  const [failed, setFailed] = useState(false);
  const book = prog.book;
  if (!book) return null;

  const totalPages = book.pageCount || 1;
  const pct = Math.min(100, Math.round((prog.currentPage / totalPages) * 100));
  const bookId = book.driveFileId || book.id;
  const src = book.coverUrl || book.cover || `/api/books/${bookId}/thumb`;
  const readUrl = `/read/${bookId}?from=${encodeURIComponent("/profile")}`;

  return (
    <div className="glass-card glass-card-hover flex items-center gap-3 p-3.5 rounded-[1.5rem]">
      <Link
        href={readUrl}
        className="h-14 w-10 sm:h-16 sm:w-11 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 shadow-xs relative block group"
      >
        {!failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-slate-400">
            <BookOpenIcon size={14} />
          </div>
        )}
      </Link>

      <div className="flex-1 min-w-0">
        <Link href={readUrl} className="hover:text-brand-600 transition-colors">
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            {book.title}
          </h4>
        </Link>
        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
          Page {prog.currentPage} of {book.pageCount || "—"} ({pct}%)
        </p>

        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-brand-600 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-end">
          <Link
            href={readUrl}
            className="text-[11px] font-bold text-brand-600 hover:underline"
          >
            Continue Reading →
          </Link>
        </div>
      </div>
    </div>
  );
}
