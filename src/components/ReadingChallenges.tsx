"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type {
  ChallengeAccentColor,
  ChallengeBadge,
  ChallengeBadgeIcon,
  ChallengeMetric,
  ChallengePreset,
  ChallengesPayload,
  EnrichedChallenge,
} from "@/lib/challengesService";
import { CHALLENGE_PRESETS } from "@/lib/challengesService";
import { Button, Spinner } from "./ui";
import { useToast } from "./ui/Toast";
import AuthPromptModal from "./AuthPromptModal";
import {
  AlertTriangleIcon,
  AwardIcon,
  BookOpenIcon,
  CalendarIcon,
  CheckIcon,
  FlameIcon,
  PlusIcon,
  SparklesIcon,
  StarIcon,
  TargetIcon,
  TrashIcon,
  TrophyIcon,
  XIcon,
  ZapIcon,
} from "./ui/icons";

type ActiveTab = "active" | "presets" | "badges";

const METRIC_META: Record<
  ChallengeMetric,
  { label: string; unit: string; presets: number[]; stepOptions: number[] }
> = {
  books: { label: "Books", unit: "books", presets: [1, 3, 6, 12, 24], stepOptions: [1] },
  pages: { label: "Pages", unit: "pages", presets: [50, 100, 250, 500], stepOptions: [5, 25] },
  minutes: { label: "Minutes", unit: "mins", presets: [120, 300, 600, 1200], stepOptions: [15, 30] },
  streak: { label: "Streak", unit: "days", presets: [7, 14, 30, 60], stepOptions: [1] },
  flashcards: { label: "Flashcards", unit: "reviews", presets: [20, 30, 50, 100], stepOptions: [5, 10] },
};

const ACCENT_STYLES: Record<
  ChallengeAccentColor,
  { topBar: string; iconBox: string; progressBar: string; pill: string }
> = {
  indigo: {
    topBar: "from-[#4F46E5] to-[#6366F1]",
    iconBox: "bg-indigo-500/12 text-[#4F46E5] ring-indigo-500/20 dark:bg-indigo-400/18 dark:text-[#c3c0ff]",
    progressBar: "from-[#4F46E5] via-[#6366F1] to-[#7C3AED]",
    pill: "bg-indigo-500/12 text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff]",
  },
  violet: {
    topBar: "from-[#7C3AED] to-purple-500",
    iconBox: "bg-violet-500/12 text-[#7C3AED] ring-violet-500/20 dark:bg-violet-400/18 dark:text-[#d2bbff]",
    progressBar: "from-[#7C3AED] via-purple-500 to-fuchsia-500",
    pill: "bg-violet-500/12 text-[#7C3AED] dark:bg-violet-400/18 dark:text-[#d2bbff]",
  },
  amber: {
    topBar: "from-amber-500 to-orange-500",
    iconBox: "bg-amber-400/18 text-[#F59E0B] ring-amber-400/30 dark:text-amber-300",
    progressBar: "from-amber-400 via-[#F59E0B] to-orange-500",
    pill: "bg-amber-400/18 text-amber-800 dark:text-amber-300",
  },
  emerald: {
    topBar: "from-emerald-500 to-teal-500",
    iconBox: "bg-emerald-500/12 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/18 dark:text-emerald-300",
    progressBar: "from-emerald-400 via-emerald-500 to-teal-500",
    pill: "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300",
  },
  rose: {
    topBar: "from-rose-500 to-pink-500",
    iconBox: "bg-rose-500/12 text-rose-600 ring-rose-500/20 dark:bg-rose-400/18 dark:text-rose-300",
    progressBar: "from-rose-500 via-pink-500 to-amber-500",
    pill: "bg-rose-500/14 text-rose-700 dark:text-rose-300",
  },
};

function renderChallengeIcon(icon: ChallengeBadgeIcon, size = 18) {
  switch (icon) {
    case "flame":
      return <FlameIcon size={size} />;
    case "book":
      return <BookOpenIcon size={size} />;
    case "zap":
      return <ZapIcon size={size} />;
    case "target":
      return <TargetIcon size={size} />;
    case "star":
      return <StarIcon size={size} filled />;
    case "trophy":
    default:
      return <TrophyIcon size={size} />;
  }
}

export default function ReadingChallenges() {
  const { status: authStatus } = useSession();
  const isAuthenticated = authStatus === "authenticated";
  const { showToast } = useToast();

  const [payload, setPayload] = useState<ChallengesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>("active");
  const [showAuthModal, setShowAuthModal] = useState(false);

  const [joiningKey, setJoiningKey] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Custom Challenge Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formMetric, setFormMetric] = useState<ChallengeMetric>("pages");
  const [formTarget, setFormTarget] = useState(100);
  const [formDuration, setFormDuration] = useState(14);
  const [formIcon, setFormIcon] = useState<ChallengeBadgeIcon>("trophy");
  const [formAccent, setFormAccent] = useState<ChallengeAccentColor>("indigo");
  const [creating, setCreating] = useState(false);

  const fetchChallenges = useCallback(async () => {
    try {
      const res = await fetch("/api/challenges");
      if (res.ok) {
        const data: ChallengesPayload = await res.json();
        setPayload(data);
      }
    } catch {
      // ignore fetch error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "loading") return;
    if (!isAuthenticated) {
      const timer = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(timer);
    }
    let active = true;
    const load = async () => {
      if (!active) return;
      await fetchChallenges();
    };
    load();
    return () => {
      active = false;
    };
  }, [authStatus, isAuthenticated, fetchChallenges]);

  const handleJoinPreset = async (preset: ChallengePreset) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setJoiningKey(preset.presetKey);
    try {
      const res = await fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presetKey: preset.presetKey,
          title: preset.title,
          description: preset.description,
          metric: preset.metric,
          target: preset.target,
          durationDays: preset.durationDays,
          badgeIcon: preset.badgeIcon,
          accentColor: preset.accentColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not join challenge");
      }
      showToast(`Joined "${preset.title}"!`, "success");
      setActiveTab("active");
      await fetchChallenges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to join", "error");
    } finally {
      setJoiningKey(null);
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    if (!formTitle.trim()) {
      showToast("Please enter a challenge title.", "error");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim(),
          description: formDesc.trim() || undefined,
          metric: formMetric,
          target: Number(formTarget),
          durationDays: Number(formDuration),
          badgeIcon: formIcon,
          accentColor: formAccent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not create challenge");
      }
      showToast("Challenge created!", "success");
      setIsCreateOpen(false);
      setFormTitle("");
      setFormDesc("");
      setActiveTab("active");
      await fetchChallenges();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create challenge", "error");
    } finally {
      setCreating(false);
    }
  };

  const handleBoostProgress = async (ch: EnrichedChallenge, delta: number) => {
    setUpdatingId(ch.id);
    try {
      const res = await fetch(`/api/challenges/${ch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manualBoostDelta: delta }),
      });
      if (!res.ok) throw new Error("Update failed");
      showToast(`Logged +${delta} ${METRIC_META[ch.metric].unit}!`, "success");
      await fetchChallenges();
    } catch {
      showToast("Failed to log progress", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCompleteChallenge = async (ch: EnrichedChallenge) => {
    setUpdatingId(ch.id);
    try {
      const res = await fetch(`/api/challenges/${ch.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!res.ok) throw new Error("Failed");
      showToast(`"${ch.title}" marked complete!`, "success");
      await fetchChallenges();
    } catch {
      showToast("Could not update challenge", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteChallenge = async (id: string) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/challenges/${id}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Challenge removed", "info");
        await fetchChallenges();
      } else {
        showToast("Could not delete challenge", "error");
      }
    } catch {
      showToast("Error deleting challenge", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const challenges = payload?.challenges ?? [];
  const activeChallenges = challenges.filter((c) => c.status === "active");
  const completedChallenges = challenges.filter((c) => c.status === "completed");
  const presets = payload?.presets ?? CHALLENGE_PRESETS;
  const badges: ChallengeBadge[] = payload?.badges ?? [];
  const summary = payload?.summary ?? {
    activeCount: 0,
    completedCount: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalBooksCompleted: 0,
    totalPagesRead: 0,
    totalFlashcardsReviewed: 0,
    earnedBadgesCount: 0,
    totalBadgesCount: 6,
  };

  const activePresetKeys = new Set(
    activeChallenges.map((c) => c.presetKey).filter(Boolean)
  );

  if (authStatus !== "loading" && !isAuthenticated) {
    return (
      <div className="space-y-6 pb-10">
        {showAuthModal && <AuthPromptModal onClose={() => setShowAuthModal(false)} />}

        <section className="glass-hero relative overflow-hidden rounded-[2rem] p-6 sm:p-9 text-white">
          <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#c3c0ff]/20 blur-3xl" />
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/16 px-3 py-1 font-label text-xs font-semibold backdrop-blur-md">
              <TrophyIcon size={13} className="text-[#F59E0B]" />
              <span>Quests & Milestone Badges</span>
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Reading Challenges
            </h1>
            <p className="text-sm sm:text-base text-[#e2dfff] leading-relaxed">
              Join curated reading sprints, set custom page or book quests, automatically sync progress from your library, and unlock milestone badges.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-label text-xs sm:text-sm font-semibold text-[#4F46E5] shadow-[0_8px_24px_-6px_rgba(15,0,105,0.28)] transition-all hover:bg-[#eef2ff] hover:-translate-y-0.5 active:scale-95"
              >
                <TrophyIcon size={15} />
                <span>Sign In to Join Challenges</span>
              </button>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#1E1B4B] dark:text-white">
            Featured Challenge Quests
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHALLENGE_PRESETS.map((preset) => {
              const style = ACCENT_STYLES[preset.accentColor];
              return (
                <div
                  key={preset.presetKey}
                  className="glass-card glass-card-hover relative overflow-hidden rounded-[2rem] p-5 flex flex-col justify-between"
                >
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.topBar}`} />
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ring-1 ${style.iconBox}`}>
                        {renderChallengeIcon(preset.badgeIcon)}
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 font-label text-[10px] font-bold ${style.pill}`}>
                        {preset.tag}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                      {preset.title}
                    </h3>
                    <p className="text-xs text-[#464555] dark:text-slate-300 leading-relaxed">
                      {preset.description}
                    </p>
                  </div>
                  <div className="glass-divider mt-4 flex items-center justify-between border-t pt-3">
                    <span className="font-label text-[11px] font-semibold text-[#777587] dark:text-slate-400">
                      Target: {preset.target} {METRIC_META[preset.metric].unit} • {preset.durationDays}d
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAuthModal(true)}
                      className="font-label text-xs font-bold text-[#4F46E5] hover:underline dark:text-[#c3c0ff]"
                    >
                      Join →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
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
                <TrophyIcon size={12} className="text-[#F59E0B]" />
                <span>Reading Challenges</span>
              </span>
              <span className="rounded-full border border-amber-300/35 bg-amber-400/20 px-2.5 py-1 font-label text-xs font-semibold text-amber-100 backdrop-blur-md">
                {summary.currentStreak} Day Streak
              </span>
              <span className="rounded-full border border-white/18 bg-white/10 px-2.5 py-1 font-label text-xs font-medium text-[#e2dfff] backdrop-blur-md">
                {summary.earnedBadgesCount} / {summary.totalBadgesCount} Badges Earned
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Reading Quests & Milestones
            </h1>
            <p className="text-sm text-[#e2dfff] leading-relaxed">
              Challenge yourself with curated reading sprints or custom goals synced automatically with your pages, completed books, streaks, and flashcard reviews.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 font-label text-xs sm:text-sm font-semibold text-[#4F46E5] shadow-[0_8px_24px_-6px_rgba(15,0,105,0.28)] transition-all hover:bg-[#eef2ff] hover:-translate-y-0.5 active:scale-95"
            >
              <PlusIcon size={15} />
              <span>Create Challenge</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("presets")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-4 py-2.5 font-label text-xs sm:text-sm font-semibold text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] transition-all hover:bg-white/30 active:scale-95"
            >
              <SparklesIcon size={14} className="text-[#F59E0B]" />
              <span>Explore Presets</span>
            </button>
          </div>
        </div>
      </section>

      {/* Schema Pending Warning Notice (if DB migration hasn't been pushed yet) */}
      {payload?.schemaPending && (
        <div className="glass-card rounded-[1.75rem] border border-amber-400/40 bg-amber-400/12 p-4 flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-[#F59E0B]">
            <AlertTriangleIcon size={18} />
          </div>
          <div className="text-xs space-y-1">
            <p className="font-bold text-[#1E1B4B] dark:text-white">
              Database Schema Sync Required for Saving Custom Challenges
            </p>
            <p className="text-[#464555] dark:text-slate-300">
              Your live reading statistics and milestone badges are already calculated below. Run{" "}
              <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/15">
                npx prisma db push
              </code>{" "}
              to create the <code className="font-mono text-[11px]">ReadingChallenge</code> table in PostgreSQL.
            </p>
          </div>
        </div>
      )}

      {/* 4 Summary Metrics */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          {
            label: "Active Quests",
            value: summary.activeCount,
            unit: "In Progress",
            sub: `${summary.totalPagesRead.toLocaleString()} total pages logged`,
            accent: "from-[#4F46E5] to-[#7C3AED]",
            iconBg: "bg-indigo-500/12 text-[#4F46E5] dark:text-[#c3c0ff] ring-indigo-500/20",
            icon: <TargetIcon size={18} />,
          },
          {
            label: "Completed",
            value: summary.completedCount,
            unit: "Conquered",
            sub: `${summary.totalBooksCompleted} books finished`,
            accent: "from-emerald-500 to-teal-600",
            iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-emerald-500/20",
            icon: <TrophyIcon size={18} />,
          },
          {
            label: "Current Streak",
            value: `${summary.currentStreak}d`,
            unit: summary.currentStreak > 0 ? "On Fire" : "Start Today",
            sub: `Best record: ${summary.longestStreak} days`,
            accent: "from-amber-500 to-orange-600",
            iconBg: "bg-amber-400/15 text-[#F59E0B] ring-amber-400/25",
            icon: <FlameIcon size={18} />,
          },
          {
            label: "Milestone Badges",
            value: `${summary.earnedBadgesCount}/${summary.totalBadgesCount}`,
            unit: "Unlocked",
            sub: `${summary.totalFlashcardsReviewed} flashcards reviewed`,
            accent: "from-violet-500 to-pink-600",
            iconBg: "bg-violet-500/12 text-[#7C3AED] dark:text-[#d2bbff] ring-violet-500/20",
            icon: <AwardIcon size={18} />,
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

      {/* Segmented Navigation Bar */}
      <div className="glass-card inline-flex flex-wrap items-center gap-1.5 rounded-full p-1.5">
        {(
          [
            { id: "active", label: `Active Challenges (${activeChallenges.length})` },
            { id: "presets", label: `Preset Quests (${presets.length})` },
            { id: "badges", label: `Completed & Badges (${summary.earnedBadgesCount})` },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-4 py-2 font-label text-xs font-semibold transition-all ${
                isActive
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="glass-card glass-shimmer h-60 rounded-[2rem] p-5"
              style={{ "--shimmer-delay": `${idx * 100}ms` } as React.CSSProperties}
            >
              <div className="flex justify-between">
                <div className="h-10 w-10 rounded-2xl bg-indigo-500/15" />
                <div className="h-5 w-20 rounded-full bg-indigo-500/12" />
              </div>
              <div className="mt-5 h-5 w-3/4 rounded-full bg-indigo-500/15" />
              <div className="mt-3 h-3 w-full rounded-full bg-indigo-500/10" />
              <div className="mt-8 h-2.5 w-full rounded-full bg-indigo-500/15" />
            </div>
          ))}
        </div>
      ) : activeTab === "active" ? (
        activeChallenges.length === 0 ? (
          <div className="glass-card rounded-[2rem] p-8 sm:p-10 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/18 text-[#F59E0B]">
              <TrophyIcon size={26} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E1B4B] dark:text-white">
                No Active Reading Challenges Yet
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#464555] dark:text-slate-300">
                Pick a curated quest below or design your own target to keep your reading momentum high.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button size="sm" onClick={() => setActiveTab("presets")}>
                <SparklesIcon size={14} />
                Browse Preset Quests
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setIsCreateOpen(true)}>
                <PlusIcon size={14} />
                Custom Challenge
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeChallenges.map((ch) => {
              const style = ACCENT_STYLES[ch.accentColor] || ACCENT_STYLES.indigo;
              const meta = METRIC_META[ch.metric];
              const isBusy = updatingId === ch.id;

              return (
                <article
                  key={ch.id}
                  className="glass-card glass-card-hover relative flex flex-col justify-between overflow-hidden rounded-[2rem] p-5"
                >
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.topBar}`} />

                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 ${style.iconBox}`}>
                        {renderChallengeIcon(ch.badgeIcon)}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[10px] font-bold ${style.pill}`}>
                          <CalendarIcon size={10} />
                          {ch.isExpired ? "Ended" : `${ch.daysLeft}d left`}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteChallenge(ch.id)}
                          title="Delete challenge"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[#777587] hover:bg-rose-500/12 hover:text-rose-600 dark:text-slate-400"
                        >
                          <TrashIcon size={13} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                        {ch.title}
                      </h3>
                      {ch.description && (
                        <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 line-clamp-2">
                          {ch.description}
                        </p>
                      )}
                    </div>

                    {/* Progress Counter & Bar */}
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-extrabold text-[#1E1B4B] dark:text-white">
                          {ch.current.toLocaleString()} / {ch.target.toLocaleString()}{" "}
                          <span className="font-medium text-xs text-[#464555] dark:text-slate-300">
                            {meta.unit}
                          </span>
                        </span>
                        <span className="font-label text-xs font-extrabold text-[#4F46E5] dark:text-[#c3c0ff]">
                          {ch.percentage}%
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-indigo-500/12 dark:bg-white/10">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${style.progressBar} transition-all duration-700`}
                          style={{ width: `${Math.max(4, ch.percentage)}%` }}
                        />
                      </div>

                      <p className="text-[11px] text-[#777587] dark:text-slate-400">
                        {ch.remaining === 0
                          ? "Target reached! Ready to claim completion."
                          : `${ch.remaining.toLocaleString()} ${meta.unit} remaining • ~${ch.dailyPaceNeeded} ${meta.unit}/day pace`}
                      </p>
                    </div>
                  </div>

                  {/* Quick Log Progress & Complete Controls */}
                  <div className="glass-divider mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5">
                    <div className="flex items-center gap-1.5">
                      {meta.stepOptions.map((step) => (
                        <button
                          key={step}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleBoostProgress(ch, step)}
                          className="glass-subtle rounded-full px-2.5 py-1 font-label text-[11px] font-semibold text-[#4F46E5] transition-colors hover:bg-white/80 dark:text-[#c3c0ff] dark:hover:bg-white/15"
                        >
                          +{step} {meta.unit === "minutes" ? "m" : ""}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCompleteChallenge(ch)}
                      className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-3 py-1.5 font-label text-[11px] font-semibold text-white shadow-sm transition-all hover:opacity-95 active:scale-95"
                    >
                      <CheckIcon size={12} />
                      <span>Complete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : activeTab === "presets" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((preset) => {
            const style = ACCENT_STYLES[preset.accentColor];
            const alreadyJoined = activePresetKeys.has(preset.presetKey);
            const isJoining = joiningKey === preset.presetKey;

            return (
              <article
                key={preset.presetKey}
                className="glass-card glass-card-hover relative flex flex-col justify-between overflow-hidden rounded-[2rem] p-5"
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.topBar}`} />

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ring-1 ${style.iconBox}`}>
                      {renderChallengeIcon(preset.badgeIcon)}
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 font-label text-[10px] font-bold ${style.pill}`}>
                      {preset.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                      {preset.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 leading-relaxed">
                      {preset.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="glass-subtle rounded-full px-2.5 py-1 font-label text-[11px] font-semibold text-[#1E1B4B] dark:text-slate-200">
                      Goal: {preset.target} {METRIC_META[preset.metric].unit}
                    </span>
                    <span className="glass-subtle rounded-full px-2.5 py-1 font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300">
                      {preset.durationDays} days
                    </span>
                  </div>
                </div>

                <div className="glass-divider mt-4 border-t pt-3.5">
                  <Button
                    size="sm"
                    variant={alreadyJoined ? "secondary" : "primary"}
                    disabled={alreadyJoined || isJoining}
                    onClick={() => handleJoinPreset(preset)}
                    className="w-full"
                  >
                    {isJoining ? (
                      <>
                        <Spinner size="sm" />
                        Joining...
                      </>
                    ) : alreadyJoined ? (
                      <>
                        <CheckIcon size={14} />
                        Already Active
                      </>
                    ) : (
                      <>
                        <PlusIcon size={14} />
                        Join Challenge
                      </>
                    )}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Milestone Badges Grid */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#1E1B4B] dark:text-white">
              Milestone Badges
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {badges.map((badge) => {
                const style = ACCENT_STYLES[badge.accentColor] || ACCENT_STYLES.indigo;
                return (
                  <div
                    key={badge.id}
                    className={`glass-card relative flex items-center gap-4 overflow-hidden rounded-[1.75rem] p-4 transition-all ${
                      badge.unlocked ? "" : "opacity-70 grayscale-[35%]"
                    }`}
                  >
                    {badge.unlocked && (
                      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.topBar}`} />
                    )}
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${
                        badge.unlocked
                          ? style.iconBox
                          : "bg-slate-400/12 text-[#777587] ring-slate-400/20"
                      }`}
                    >
                      {renderChallengeIcon(badge.icon, 22)}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-[#1E1B4B] dark:text-white">
                          {badge.title}
                        </h3>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 font-label text-[10px] font-bold ${
                            badge.unlocked
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "glass-subtle text-[#777587] dark:text-slate-400"
                          }`}
                        >
                          {badge.unlocked ? "Unlocked" : "Locked"}
                        </span>
                      </div>
                      <p className="text-xs text-[#464555] dark:text-slate-300 line-clamp-2">
                        {badge.description}
                      </p>
                      <p className="font-label text-[11px] font-semibold text-[#4F46E5] dark:text-[#c3c0ff]">
                        {badge.progressText}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Completed Challenges Trophy History */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-[#1E1B4B] dark:text-white">
              Completed Challenges ({completedChallenges.length})
            </h2>
            {completedChallenges.length === 0 ? (
              <div className="glass-card rounded-[2rem] p-6 text-center text-xs text-[#464555] dark:text-slate-300">
                Complete your first challenge to enshrine it in your trophy history!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {completedChallenges.map((ch) => {
                  const style = ACCENT_STYLES[ch.accentColor] || ACCENT_STYLES.emerald;
                  return (
                    <div
                      key={ch.id}
                      className="glass-card relative flex items-center justify-between gap-3 overflow-hidden rounded-[1.75rem] p-4"
                    >
                      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.topBar}`} />
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 ${style.iconBox}`}>
                          {renderChallengeIcon(ch.badgeIcon)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[#1E1B4B] dark:text-white">
                            {ch.title}
                          </h3>
                          <p className="text-[11px] text-[#464555] dark:text-slate-300">
                            {ch.target} {METRIC_META[ch.metric].unit} •{" "}
                            {ch.completedAt
                              ? new Date(ch.completedAt).toLocaleDateString()
                              : "Completed"}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteChallenge(ch.id)}
                        title="Remove from history"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#777587] hover:bg-rose-500/12 hover:text-rose-600"
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Create Custom Challenge Modal */}
      {isCreateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Custom Reading Challenge"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181445]/50 p-4 backdrop-blur-md"
        >
          <div className="glass-modal w-full max-w-lg rounded-[2rem] p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrophyIcon size={18} className="text-[#F59E0B]" />
                <h2 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                  Create Custom Challenge
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#777587] hover:bg-indigo-500/10"
              >
                <XIcon size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateCustom} className="mt-4 space-y-4">
              <div>
                <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                  Challenge Title
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Spring Deep Reading Sprint"
                  className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2.5 text-xs font-semibold outline-none"
                />
              </div>

              <div>
                <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                  Motivation / Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="What are you aiming to accomplish?"
                  className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs outline-none"
                />
              </div>

              <div>
                <span className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200 mb-1.5">
                  Tracked Metric
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(Object.keys(METRIC_META) as ChallengeMetric[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setFormMetric(m);
                        setFormTarget(METRIC_META[m].presets[1] ?? METRIC_META[m].presets[0]);
                      }}
                      className={`rounded-full py-1.5 font-label text-[11px] font-semibold transition-all ${
                        formMetric === m
                          ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                          : "glass-subtle text-[#464555] dark:text-slate-200"
                      }`}
                    >
                      {METRIC_META[m].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Target ({METRIC_META[formMetric].unit})
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    value={formTarget}
                    onChange={(e) => setFormTarget(Number(e.target.value))}
                    className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs font-bold outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {METRIC_META[formMetric].presets.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setFormTarget(p)}
                        className="glass-subtle rounded-full px-2 py-0.5 font-label text-[10px] font-semibold text-[#4F46E5] dark:text-[#c3c0ff]"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200">
                    Duration (days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    className="glass-input mt-1 w-full rounded-2xl px-3.5 py-2 text-xs font-bold outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[7, 14, 30, 90, 365].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setFormDuration(d)}
                        className="glass-subtle rounded-full px-2 py-0.5 font-label text-[10px] font-semibold text-[#4F46E5] dark:text-[#c3c0ff]"
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300 mb-1.5">
                    Badge Icon
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["trophy", "flame", "book", "zap", "target", "star"] as const).map(
                      (iconName) => (
                        <button
                          key={iconName}
                          type="button"
                          onClick={() => setFormIcon(iconName)}
                          className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
                            formIcon === iconName
                              ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                              : "glass-subtle text-[#464555] dark:text-slate-300"
                          }`}
                        >
                          {renderChallengeIcon(iconName, 14)}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <span className="block font-label text-[11px] font-semibold text-[#464555] dark:text-slate-300 mb-1.5">
                    Accent Glow
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["indigo", "violet", "amber", "emerald", "rose"] as const).map(
                      (colorName) => (
                        <button
                          key={colorName}
                          type="button"
                          onClick={() => setFormAccent(colorName)}
                          className={`rounded-full px-2.5 py-1 font-label text-[10px] font-semibold capitalize transition-all ${
                            formAccent === colorName
                              ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                              : "glass-subtle text-[#464555] dark:text-slate-300"
                          }`}
                        >
                          {colorName}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={creating}>
                  {creating ? <Spinner size="sm" /> : "Launch Challenge"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
