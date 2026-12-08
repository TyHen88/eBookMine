"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { DashboardData } from "@/lib/dashboardService";
import { Button, MenuHeroCard, Spinner, BookLoader } from "./ui";
import { useToast } from "./ui/Toast";
import AuthPromptModal from "./AuthPromptModal";
import BookThumbnailImg from "./BookThumbnailImg";
import { prefetchPdf } from "@/lib/pdfCache";
import {
  BookOpenIcon,
  ChevronRightIcon,
  PlusIcon,
  SparklesIcon,
  XIcon,
  CheckIcon,
  InfoIcon,
  ClockIcon,
  FileTextIcon,
  LayersIcon,
  SlidersIcon,
  TranslateIcon,
  TrophyIcon,
  UsersIcon,
  StarIcon,
} from "./ui/icons";

const GOAL_PRESETS = [15, 25, 50, 100, 250, 800];

export default function Dashboard() {
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated";
  const { showToast } = useToast();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Goal Form State
  const [goalType, setGoalType] = useState("daily_pages");
  const [goalTarget, setGoalTarget] = useState(25);
  const [submittingGoal, setSubmittingGoal] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const goalDialogTitleId = useId();

  const userName =
    session?.user?.name || session?.user?.email?.split("@")[0] || "Reader";

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) {
          setData(d);
          if (d?.goals?.[0]?.target) {
            setGoalTarget(d.goals[0].target);
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Sync native <dialog> modal state and light-dismiss fallback when closedBy is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (showGoalModal) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [showGoalModal]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setShowGoalModal(false);
    };
    dialog.addEventListener("close", handleClose);

    let cleanupFallback: (() => void) | undefined;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, []);

  const handleOpenSetGoal = () => {
    if (!isAuthenticated) {
      showToast("Please sign in to customize your reading goals", "info");
      setShowAuthModal(true);
      return;
    }
    if (data?.goals?.[0]?.target) {
      setGoalTarget(data.goals[0].target);
    }
    setShowGoalModal(true);
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }

    setSubmittingGoal(true);
    try {
      const res = await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: goalType,
          target: Number(goalTarget),
          period: goalType.startsWith("daily")
            ? "daily"
            : goalType.startsWith("weekly")
            ? "weekly"
            : "monthly",
        }),
      });

      if (res.ok) {
        showToast("Reading goal updated successfully!", "success");
        setShowGoalModal(false);
        fetch("/api/dashboard")
          .then((r) => r.json())
          .then((d) => {
            if (!d.error) setData(d);
          });
      } else {
        showToast("Failed to update goal. Please try again.", "error");
      }
    } catch {
      showToast("Error updating goal.", "error");
    } finally {
      setSubmittingGoal(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex h-80 items-center justify-center">
        <BookLoader label="Loading Workspace & Goal Metrics..." />
      </div>
    );
  }

  const stats = data?.statistics;
  const booksCompleted = stats?.booksCompleted ?? 0;
  const booksReading = stats?.booksReading ?? (data?.continueReading?.length || 0);
  const pagesRead = stats?.pagesRead ?? 0;
  const readingTimeMinutes = stats?.readingTimeMinutes ?? Math.round(pagesRead * 2.5);
  const readingHours = Math.floor(readingTimeMinutes / 60);
  const readingMins = readingTimeMinutes % 60;
  const currentStreak = stats?.currentStreak ?? 0;
  const longestStreak = stats?.longestStreak ?? currentStreak;
  const avgQuizScore = stats?.avgQuizScore ?? 0;
  const flashcardsReviewed = stats?.flashcardsReviewed ?? 0;

  const activeGoal = data?.goals?.[0];
  const goalTargetVal = activeGoal?.target || 25;
  const goalCurrentVal =
    activeGoal?.current || Math.min(pagesRead, goalTargetVal);
  const goalPct = Math.min(100, Math.round((goalCurrentVal / goalTargetVal) * 100));
  const goalRemaining = Math.max(0, goalTargetVal - goalCurrentVal);

  // Weekly reading activity calculated from real user data (Mon = 0 .. Sun = 6)
  const weeklyDays = stats?.dailyDaysLabels || [
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
    "Sun",
  ];
  const activityData = stats?.dailyPagesRead || [0, 0, 0, 0, 0, 0, 0];
  const weeklyActiveBools = stats?.weeklyActivity || [
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ];
  const todayIdx = (new Date().getDay() + 6) % 7;
  const maxPages = Math.max(...activityData, 20);
  const weeklyTotalPages = activityData.reduce((acc, v) => acc + v, 0);
  const activeDaysCount = weeklyActiveBools.filter(Boolean).length;
  const dailyAvgPages = Math.round(weeklyTotalPages / 7);

  const topContinue = data?.continueReading?.[0] ?? null;
  const formattedToday = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in pb-10">
      {/* Auth Prompt Modal */}
      {showAuthModal && (
        <AuthPromptModal onClose={() => setShowAuthModal(false)} />
      )}

      {/* Compact Liquid Glass Dashboard Menu Banner */}
      <MenuHeroCard
        theme="indigo"
        layout="split"
        icon={<SparklesIcon size={19} />}
        eyebrow={isAuthenticated ? `Welcome back, ${userName}` : "eBookMine Workspace"}
        badges={
          <>
            <span className="glass-subtle inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[10px] font-medium text-[#464555] dark:text-slate-300">
              <ClockIcon size={10} />
              <span>{formattedToday}</span>
            </span>
            {booksReading > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-label text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {booksReading} Active
              </span>
            )}
          </>
        }
        title={
          isAuthenticated
            ? "Reading Momentum"
            : "Read, Understand & Master Any PDF"
        }
        description={
          isAuthenticated
            ? "Track daily targets, review spaced-repetition flashcards, and maintain your study streak."
            : "Sign in to sync your eBook library, reading progress, and AI RAG study tools."
        }
        actions={
          <>
            <Link
              href="/library"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-3.5 py-1.5 font-label text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5)] transition-all hover:opacity-95 active:scale-95"
            >
              <BookOpenIcon size={13} />
              <span>Open Library</span>
            </Link>

            <button
              type="button"
              onClick={handleOpenSetGoal}
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-xs font-semibold text-[#1E1B4B] transition-all hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12 active:scale-95"
            >
              <PlusIcon size={13} />
              <span>Set Goal</span>
            </button>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-ai-bot"))}
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-xs font-semibold text-[#1E1B4B] transition-all hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12 active:scale-95"
            >
              <SparklesIcon size={13} className="text-[#F59E0B]" />
              <span>AI Bot</span>
            </button>

            <Link
              href="/flashcards"
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-xs font-semibold text-[#7C3AED] transition-all hover:bg-white/80 dark:text-[#d2bbff] dark:hover:bg-white/12 active:scale-95"
            >
              <LayersIcon size={13} />
              <span>Flashcards</span>
            </Link>

            <Link
              href="/challenges"
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-xs font-semibold text-amber-700 transition-all hover:bg-white/80 dark:text-amber-300 dark:hover:bg-white/12 active:scale-95"
            >
              <TrophyIcon size={13} />
              <span>Challenges</span>
            </Link>
          </>
        }
        rightSlot={
          topContinue ? (
            <div className="glass-menu-inner flex items-center gap-3 rounded-xl p-2.5 sm:p-3">
              <BookThumbnailImg
                bookId={topContinue.book.id}
                cover={topContinue.book.cover}
                title={topContinue.book.title}
                className="h-14 w-10 shrink-0 rounded-lg shadow-sm ring-1 ring-white/40 dark:ring-white/15"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:text-[#c3c0ff]">
                    Jump Back In
                  </span>
                  <span className="font-label text-[10px] font-bold text-[#1E1B4B] dark:text-white">
                    {topContinue.progress.progressPercentage}%
                  </span>
                </div>
                <h2 className="truncate text-xs font-bold text-[#1E1B4B] dark:text-white">
                  {topContinue.book.title}
                </h2>
                <div className="h-1 w-full overflow-hidden rounded-full bg-indigo-500/15 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED]"
                    style={{
                      width: `${Math.max(4, topContinue.progress.progressPercentage)}%`,
                    }}
                  />
                </div>
              </div>
              <Link
                href={`/read/${topContinue.book.id}`}
                onMouseEnter={() =>
                  prefetchPdf(`/api/books/${topContinue.book.id}/file`)
                }
                onTouchStart={() =>
                  prefetchPdf(`/api/books/${topContinue.book.id}/file`)
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-3 py-1.5 font-label text-[11px] font-semibold text-white shadow-sm transition-all hover:opacity-95 active:scale-95"
              >
                <span>Resume</span>
                <ChevronRightIcon size={12} />
              </Link>
            </div>
          ) : (
            <div className="glass-menu-inner flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1E1B4B] dark:text-white">
                  Daily Target: {goalTargetVal} pages
                </p>
                <p className="text-[11px] text-[#464555] dark:text-slate-300 truncate">
                  Open any PDF to track pages & highlights
                </p>
              </div>
              <Link
                href="/library"
                className="inline-flex shrink-0 items-center gap-1 font-label text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
              >
                <span>Browse</span>
                <ChevronRightIcon size={12} />
              </Link>
            </div>
          )
        }
      />

      {/* Guest Mode Onboarding & Showcase Banner */}
      {!isAuthenticated && (
        <div className="glass-card rounded-[2rem] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/18 text-[#F59E0B] shrink-0 ring-1 ring-amber-400/35">
                <InfoIcon size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                  Unlock Full AI Study Features & Cloud Library Sync
                </h3>
                <p className="text-xs text-[#464555] dark:text-slate-300">
                  Sign in to save highlights, personal notes, chapter quiz scores, and daily streaks.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => setShowAuthModal(true)}
              className="py-2 px-5 text-xs shrink-0"
            >
              Sign In Now
            </Button>
          </div>
        </div>
      )}

      {/* Top 4 Metric Cards Grid */}
      <section
        aria-label="Key Reading Statistics"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <MetricCard
          label="Completed"
          value={booksCompleted}
          unit="Books"
          subtitle={`${booksReading} currently in progress`}
          accentClass="from-blue-500 to-indigo-600"
          iconBgClass="bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 ring-blue-500/20"
          icon={<BookOpenIcon size={18} />}
        />
        <MetricCard
          label="Pages Read"
          value={pagesRead.toLocaleString()}
          unit="Pages"
          subtitle={
            readingHours > 0
              ? `~${readingHours}h ${readingMins}m reading time`
              : `~${readingMins}m reading time`
          }
          accentClass="from-brand-500 to-purple-600"
          iconBgClass="bg-brand-500/10 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400 ring-brand-500/20"
          icon={<FileTextIcon size={18} />}
        />
        <MetricCard
          label="Study Streak"
          value={`${currentStreak} ${currentStreak === 1 ? "Day" : "Days"}`}
          unit={currentStreak > 0 ? "Active" : "Start Today"}
          subtitle={`Best record: ${longestStreak} ${
            longestStreak === 1 ? "day" : "days"
          }`}
          accentClass="from-amber-500 to-orange-600"
          iconBgClass="bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 ring-amber-500/20"
          icon={<FlameIcon size={18} />}
        />
        <MetricCard
          label="Quiz Mastery"
          value={`${avgQuizScore}%`}
          unit="Avg Score"
          subtitle={`${flashcardsReviewed} flashcards reviewed`}
          accentClass="from-emerald-500 to-teal-600"
          iconBgClass="bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 ring-emerald-500/20"
          icon={<BoltIcon size={18} />}
        />
      </section>

      {/* Main Analytics Grid: Daily Goal Progress (4 cols) & Weekly Reading Activity (8 cols) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Active Reading Goal Card */}
        <div className="glass-card flex flex-col justify-between rounded-[2rem] p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#1E1B4B] dark:text-white">
                Daily Goal Progress
              </h2>
              <p className="text-xs text-[#464555] dark:text-slate-300">
                Your daily page reading target
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenSetGoal}
              className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[11px] font-semibold text-[#4F46E5] transition-all hover:bg-white/80 dark:text-[#c3c0ff] dark:hover:bg-white/15"
            >
              <SlidersIcon size={12} />
              <span>Configure</span>
            </button>
          </div>

          <div className="my-5 flex flex-col items-center justify-center text-center">
            {/* Upgraded SVG Ring Gauge */}
            <div className="relative flex h-36 w-36 sm:h-40 sm:w-40 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                <defs>
                  <linearGradient
                    id="goalRingGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#4F46E5" />
                    <stop offset="55%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <path
                  className="text-indigo-500/12 dark:text-white/10"
                  strokeWidth="3.2"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  stroke="url(#goalRingGrad)"
                  strokeDasharray={`${goalPct}, 100`}
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  fill="none"
                  className="transition-all duration-1000 ease-out"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E1B4B] dark:text-white">
                  {goalPct}%
                </span>
                <span className="mt-0.5 rounded-full bg-indigo-500/12 px-2.5 py-0.5 font-label text-[10px] font-semibold uppercase tracking-wider text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff]">
                  {goalPct >= 100 ? "Completed" : "Goal"}
                </span>
              </div>
            </div>

            <p className="mt-3 text-sm font-bold text-[#1E1B4B] dark:text-white">
              {goalCurrentVal.toLocaleString()} / {goalTargetVal.toLocaleString()}{" "}
              Pages Today
            </p>
            <p className="mt-0.5 text-xs text-[#464555] dark:text-slate-300">
              {goalPct >= 100
                ? "Daily reading goal achieved! Great job!"
                : `${goalRemaining.toLocaleString()} more ${
                    goalRemaining === 1 ? "page" : "pages"
                  } to reach your target.`}
            </p>
          </div>

          {/* Goal Breakdown Footer */}
          <div className="glass-divider grid grid-cols-2 gap-2.5 pt-3.5 border-t">
            <div className="glass-subtle rounded-2xl px-3.5 py-2.5">
              <span className="block font-label text-[10px] font-semibold text-[#777587] dark:text-slate-400">
                Daily Target
              </span>
              <span className="text-xs font-extrabold text-[#1E1B4B] dark:text-white">
                {goalTargetVal.toLocaleString()} pages
              </span>
            </div>
            <div className="glass-subtle rounded-2xl px-3.5 py-2.5">
              <span className="block font-label text-[10px] font-semibold text-[#777587] dark:text-slate-400">
                Remaining
              </span>
              <span className="text-xs font-extrabold text-[#4F46E5] dark:text-[#c3c0ff]">
                {goalRemaining === 0
                  ? "Done!"
                  : `${goalRemaining.toLocaleString()} pages`}
              </span>
            </div>
          </div>
        </div>

        {/* Weekly Reading Activity Bar Chart */}
        <div className="glass-card flex flex-col justify-between rounded-[2rem] p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#1E1B4B] dark:text-white">
                  Weekly Reading Activity
                </h2>
                <span className="rounded-full bg-indigo-500/12 px-2.5 py-0.5 font-label text-[10px] font-semibold text-[#4F46E5] ring-1 ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-[#c3c0ff] dark:ring-indigo-300/25">
                  This Week
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#464555] dark:text-slate-300">
                Pages read each day from Monday to Sunday
              </p>
            </div>

            {/* Weekly Summary Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="glass-subtle rounded-2xl px-3 py-1.5">
                <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-[#777587] dark:text-slate-400">
                  Week Total
                </span>
                <span className="text-xs font-extrabold text-[#1E1B4B] dark:text-white">
                  {weeklyTotalPages.toLocaleString()} pages
                </span>
              </div>
              <div className="glass-subtle rounded-2xl px-3 py-1.5">
                <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-[#777587] dark:text-slate-400">
                  Daily Avg
                </span>
                <span className="text-xs font-extrabold text-[#1E1B4B] dark:text-white">
                  {dailyAvgPages} pages
                </span>
              </div>
              <div className="glass-subtle rounded-2xl px-3 py-1.5">
                <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-[#777587] dark:text-slate-400">
                  Active Days
                </span>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  {activeDaysCount} / 7 days
                </span>
              </div>
            </div>
          </div>

          {/* 7-Day Bar Chart Area */}
          <div className="relative mt-6 pt-2">
            {/* Subtle horizontal reference grid lines */}
            <div className="pointer-events-none absolute inset-x-0 top-6 bottom-8 flex flex-col justify-between">
              <div className="border-b border-dashed border-[#1E1B4B]/10 dark:border-white/10" />
              <div className="border-b border-dashed border-[#1E1B4B]/10 dark:border-white/10" />
              <div className="border-b border-dashed border-[#1E1B4B]/10 dark:border-white/10" />
            </div>

            <div className="relative z-10 grid grid-cols-7 gap-2 sm:gap-3.5 items-end">
              {weeklyDays.map((day, idx) => {
                const pages = activityData[idx] || 0;
                const isToday = idx === todayIdx;
                const isActive = pages > 0 || weeklyActiveBools[idx];
                const barHeight =
                  pages > 0
                    ? Math.max(18, Math.min(100, Math.round((pages / maxPages) * 100)))
                    : isToday
                    ? 12
                    : 8;

                return (
                  <div
                    key={`${day}-${idx}`}
                    className="group flex flex-col items-center gap-2"
                  >
                    {/* Page count label above bar */}
                    <span
                      className={`font-label text-[10px] font-semibold transition-all ${
                        pages > 0
                          ? "text-[#4F46E5] dark:text-[#c3c0ff]"
                          : isToday
                          ? "text-[#1E1B4B] dark:text-slate-200"
                          : "text-[#777587] dark:text-slate-500 group-hover:text-[#464555] dark:group-hover:text-slate-300"
                      }`}
                    >
                      {pages}p
                    </span>

                    {/* Bar Track */}
                    <div
                      className={`relative flex h-32 sm:h-36 w-full max-w-[44px] items-end overflow-hidden rounded-full p-1 transition-colors backdrop-blur-md ${
                        isToday
                          ? "bg-indigo-500/12 ring-1 ring-[#4F46E5]/35 dark:bg-indigo-400/15 dark:ring-indigo-300/35"
                          : "bg-white/50 ring-1 ring-white/60 dark:bg-white/8 dark:ring-white/10 group-hover:bg-white/75 dark:group-hover:bg-white/12"
                      }`}
                    >
                      <div
                        className={`w-full rounded-full transition-all duration-700 ${
                          pages > 0
                            ? isToday
                              ? "bg-gradient-to-t from-[#4F46E5] via-[#6366F1] to-[#7C3AED] shadow-md shadow-indigo-500/35"
                              : "bg-gradient-to-t from-[#4F46E5]/85 to-[#7C3AED]/85 group-hover:from-[#4F46E5] group-hover:to-[#7C3AED]"
                            : isToday
                            ? "bg-[#4F46E5]/45 dark:bg-indigo-400/45"
                            : "bg-indigo-500/15 dark:bg-white/15"
                        }`}
                        style={{ height: `${barHeight}%` }}
                      />
                    </div>

                    {/* Day Label & Active Indicator */}
                    <div className="flex flex-col items-center gap-1">
                      <span
                        className={`font-label text-[11px] font-semibold ${
                          isToday
                            ? "text-[#4F46E5] dark:text-[#c3c0ff]"
                            : "text-[#464555] dark:text-slate-300"
                        }`}
                      >
                        {day}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive
                            ? "bg-emerald-500"
                            : isToday
                            ? "bg-[#4F46E5]"
                            : "bg-transparent"
                        }`}
                        title={
                          isActive
                            ? "Reading logged"
                            : isToday
                            ? "Today"
                            : undefined
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card Footer Insight */}
          <div className="glass-divider mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-[#464555] dark:text-slate-300">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#4F46E5]" />
                <span>Today ({weeklyDays[todayIdx]})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Active study day</span>
              </span>
            </div>
            <span>
              Total study time:{" "}
              <strong className="font-bold text-[#1E1B4B] dark:text-white">
                {readingHours > 0
                  ? `${readingHours}h ${readingMins}m`
                  : `${readingMins} mins`}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Continue Reading Section */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg sm:text-[22px] font-bold tracking-[-0.01em] text-[#1E1B4B] dark:text-white">
              Continue Reading
            </h2>
            {data?.continueReading && data.continueReading.length > 0 && (
              <span className="glass-subtle rounded-full px-2.5 py-0.5 font-label text-xs font-semibold text-[#4F46E5] dark:text-[#c3c0ff]">
                {data.continueReading.length}
              </span>
            )}
          </div>
          <Link
            href="/library"
            className="inline-flex items-center gap-1 font-label text-xs font-semibold text-[#4F46E5] transition-colors hover:text-[#7C3AED] dark:text-[#c3c0ff] dark:hover:text-white"
          >
            <span>All Books</span>
            <ChevronRightIcon size={14} />
          </Link>
        </div>

        {data?.continueReading && data.continueReading.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.continueReading.map((item) => {
              const pct = Math.min(
                100,
                Math.max(0, Math.round(item.progress.progressPercentage || 0))
              );
              const pagesLeft = Math.max(
                0,
                (item.progress.totalPages || 0) -
                  (item.progress.currentPage || 0)
              );

              return (
                <div
                  key={item.book.id}
                  className="glass-card glass-card-hover group relative flex flex-col justify-between rounded-[2rem] p-4 sm:p-5"
                >
                  <div className="flex items-start gap-3.5">
                    <Link
                      href={`/read/${item.book.id}`}
                      onMouseEnter={() =>
                        prefetchPdf(`/api/books/${item.book.id}/file`)
                      }
                      className="shrink-0"
                    >
                      <BookThumbnailImg
                        bookId={item.book.id}
                        cover={item.book.cover}
                        title={item.book.title}
                        className="h-20 w-14 sm:h-22 sm:w-16 rounded-2xl shadow-sm ring-1 ring-white/60 transition-transform duration-300 group-hover:scale-105 dark:ring-white/15"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/read/${item.book.id}`}
                          className="min-w-0 flex-1"
                        >
                          <h3
                            className="line-clamp-1 text-sm font-bold text-[#1E1B4B] group-hover:text-[#4F46E5] dark:text-white dark:group-hover:text-[#c3c0ff] transition-colors"
                            title={item.book.title}
                          >
                            {item.book.title}
                          </h3>
                        </Link>
                        <span className="shrink-0 rounded-full bg-indigo-500/12 px-2 py-0.5 font-label text-[10px] font-semibold text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff]">
                          {pct}%
                        </span>
                      </div>

                      <p className="mt-0.5 truncate text-xs text-[#464555] dark:text-slate-300">
                        {item.book.author && item.book.author !== "Unknown"
                          ? item.book.author
                          : "Personal eBook"}
                      </p>

                      <div className="mt-2 flex items-center justify-between text-xs font-medium text-[#464555] dark:text-slate-300">
                        <span>
                          Page {item.progress.currentPage} of{" "}
                          {item.progress.totalPages}
                        </span>
                        <span className="font-label text-[11px] text-[#777587] dark:text-slate-400">
                          {pagesLeft}p left
                        </span>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-indigo-500/12 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] via-[#6366F1] to-[#7C3AED] transition-all duration-500"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="glass-divider mt-3.5 flex items-center justify-between gap-2 border-t pt-3">
                    <Link
                      href={`/book/${item.book.id}`}
                      className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#464555] hover:text-[#4F46E5] dark:text-slate-300 dark:hover:text-[#c3c0ff] transition-colors"
                    >
                      <SparklesIcon size={12} className="text-[#F59E0B]" />
                      <span>Book Info & AI</span>
                    </Link>

                    <Link
                      href={`/read/${item.book.id}`}
                      onMouseEnter={() =>
                        prefetchPdf(`/api/books/${item.book.id}/file`)
                      }
                      onTouchStart={() =>
                        prefetchPdf(`/api/books/${item.book.id}/file`)
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-3.5 py-1.5 font-label text-xs font-semibold text-white shadow-sm transition-all hover:shadow-md active:scale-95"
                    >
                      <span>Read</span>
                      <ChevronRightIcon size={12} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-card rounded-[2rem] p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/12 text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff]">
              <BookOpenIcon size={22} />
            </div>
            <p className="mt-3 text-sm font-bold text-[#1E1B4B] dark:text-white">
              No active books in progress
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#464555] dark:text-slate-300">
              Pick a book from your library to start reading, highlighting key concepts, and tracking your daily progress.
            </p>
            <Link
              href="/library"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-5 py-2.5 font-label text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5"
            >
              <BookOpenIcon size={14} />
              <span>Browse Library</span>
            </Link>
          </div>
        )}
      </section>

      {/* Quick AI Workspace & Tools Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-[22px] font-bold tracking-[-0.01em] text-[#1E1B4B] dark:text-white">
            Workspace Shortcuts
          </h2>
          <span className="text-xs text-[#464555] dark:text-slate-300">
            Tools to read, translate, and collaborate
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          <Link
            href="/library"
            className="glass-card glass-card-hover group flex items-center gap-3 rounded-[1.5rem] p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/12 text-[#4F46E5] transition-transform group-hover:scale-105 dark:bg-indigo-400/18 dark:text-[#c3c0ff]">
              <BookOpenIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                eBook Library
              </h3>
              <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                Browse & manage PDFs
              </p>
            </div>
          </Link>

          <Link
            href="/flashcards"
            className="glass-card glass-card-hover group flex items-center gap-3 rounded-[1.5rem] p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-500/12 text-[#7C3AED] transition-transform group-hover:scale-105 dark:bg-violet-400/18 dark:text-[#d2bbff]">
              <LayersIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                Flashcards
              </h3>
              <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                SM-2 study studio
              </p>
            </div>
          </Link>

          <Link
            href="/challenges"
            className="glass-card glass-card-hover group flex items-center gap-3 rounded-[1.5rem] p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/18 text-[#F59E0B] transition-transform group-hover:scale-105 dark:bg-amber-400/18 dark:text-amber-300">
              <TrophyIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                Challenges
              </h3>
              <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                Quests & badges
              </p>
            </div>
          </Link>

          <Link
            href="/translate"
            className="glass-card glass-card-hover group flex items-center gap-3 rounded-[1.5rem] p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 transition-transform group-hover:scale-105 dark:bg-sky-400/18 dark:text-sky-300">
              <TranslateIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                AI Translate
              </h3>
              <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                English & Khmer
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-ai-bot"))}
            className="glass-card glass-card-hover group flex items-center gap-3 rounded-[1.5rem] p-4 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-purple-500/12 text-purple-600 transition-transform group-hover:scale-105 dark:bg-purple-400/18 dark:text-purple-300">
              <SparklesIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                Floating AI Bot
              </h3>
              <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                Companion chat
              </p>
            </div>
          </button>

          <Link
            href={isAuthenticated ? "/groups" : "/login"}
            className="glass-card glass-card-hover group flex items-center gap-3 rounded-[1.5rem] p-4"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 transition-transform group-hover:scale-105 dark:bg-emerald-400/18 dark:text-emerald-300">
              <UsersIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
                Reading Groups
              </h3>
              <p className="truncate text-[11px] text-[#464555] dark:text-slate-300">
                Shared folders
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Native <dialog> Modal for Setting Reading Goal */}
      <dialog
        ref={dialogRef}
        aria-labelledby={goalDialogTitleId}
        {...({ closedby: "any" } as any)}
        className="glass-modal m-auto w-full max-w-md rounded-[2rem] p-6 text-[#1E1B4B] backdrop:bg-[#181445]/35 backdrop:backdrop-blur-md dark:text-[#f3eeff]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={goalDialogTitleId}
              className="text-base font-bold text-[#1E1B4B] dark:text-white"
            >
              Configure Reading Goal
            </h2>
            <p className="mt-0.5 text-xs text-[#464555] dark:text-slate-300">
              Choose your target pages per day to stay consistent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGoalModal(false)}
            aria-label="Close goal configuration dialog"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#777587] transition-colors hover:bg-indigo-500/10 hover:text-[#1E1B4B] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <XIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleCreateGoal} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="goal-target-input"
              className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200"
            >
              Target Pages Per Day
            </label>
            <input
              id="goal-target-input"
              type="number"
              min="1"
              max="2000"
              autoFocus
              value={goalTarget}
              onChange={(e) => setGoalTarget(Number(e.target.value))}
              className="glass-input mt-1.5 w-full rounded-2xl px-4 py-2.5 text-sm font-bold outline-none"
            />
          </div>

          {/* Quick Preset Pills */}
          <div>
            <span className="block font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300 mb-2">
              Quick Presets
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGoalTarget(preset)}
                  className={`rounded-full py-1.5 font-label text-xs font-semibold transition-all ${
                    goalTarget === preset
                      ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                      : "glass-subtle text-[#464555] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
                  }`}
                >
                  {preset}p
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowGoalModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="px-5"
              disabled={submittingGoal}
            >
              {submittingGoal ? <Spinner size="sm" /> : "Save Target"}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

function MetricCard({
  label,
  value,
  unit,
  subtitle,
  icon,
  accentClass,
  iconBgClass,
}: {
  label: string;
  value: string | number;
  unit: string;
  subtitle: string;
  icon: ReactNode;
  accentClass: string;
  iconBgClass: string;
}) {
  return (
    <div className="glass-card glass-card-hover group relative flex flex-col justify-between overflow-hidden rounded-[2rem] p-4 sm:p-5">
      {/* Top thin specular gradient accent bar */}
      <div
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accentClass} opacity-85`}
      />

      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-label text-xs font-semibold text-[#464555] dark:text-slate-300">
            {label}
          </span>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1E1B4B] dark:text-white">
              {value}
            </span>
            <span className="glass-subtle rounded-full px-2 py-0.5 font-label text-[10px] font-semibold text-[#464555] dark:text-slate-200">
              {unit}
            </span>
          </div>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 transition-transform duration-300 group-hover:scale-110 ${iconBgClass}`}
        >
          {icon}
        </div>
      </div>

      <div className="glass-divider mt-3.5 flex items-center justify-between border-t pt-2.5 text-[11px] font-medium text-[#464555] dark:text-slate-300">
        <span className="truncate">{subtitle}</span>
      </div>
    </div>
  );
}

function FlameIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

function BoltIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}
