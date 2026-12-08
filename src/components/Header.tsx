"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  BookOpenIcon,
  GridIcon,
  LayersIcon,
  LogoIcon,
  LogOutIcon,
  SettingsIcon,
  SparklesIcon,
  TranslateIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from "./ui/icons";

export default function Header() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const isAuthenticated = status === "authenticated";
  const isOwner =
    (session as any)?.isOwner === true ||
    (session?.user as any)?.role === "ADMIN";
  const userName =
    session?.user?.name || session?.user?.email?.split("@")[0] || "User";

  const topNavItems = [
    {
      href: "/",
      label: "Dashboard",
      icon: GridIcon,
      active: pathname === "/",
    },
    {
      href: "/library",
      label: "Library",
      icon: BookOpenIcon,
      active: pathname === "/library" || pathname?.startsWith("/book/"),
    },
    {
      href: "/flashcards",
      label: "Flashcards",
      icon: LayersIcon,
      active: pathname === "/flashcards",
    },
    {
      href: "/challenges",
      label: "Challenges",
      icon: TrophyIcon,
      active: pathname === "/challenges",
    },
    {
      href: "/translate",
      label: "Translate",
      icon: TranslateIcon,
      active: pathname === "/translate",
    },
    ...(isAuthenticated
      ? [
          {
            href: "/groups",
            label: "Groups",
            icon: UsersIcon,
            active:
              pathname === "/groups" || pathname?.startsWith("/groups/"),
          },
        ]
      : []),
  ];

  const activeSection =
    topNavItems.find((i) => i.active)?.label ||
    (pathname === "/profile"
      ? "Profile"
      : pathname === "/admin"
      ? "Admin"
      : pathname === "/flashcards"
      ? "Flashcards"
      : pathname === "/challenges"
      ? "Challenges"
      : "Workspace");

  return (
    <header
      className="sticky top-0 z-30 w-full border-b border-white/65 bg-white/68 shadow-[0_8px_28px_-10px_rgba(79,70,229,0.14)] backdrop-blur-[28px] saturate-[180%] transition-colors duration-200 dark:border-white/12 dark:bg-[#110e2e]/72 dark:shadow-[0_10px_32px_-10px_rgba(0,0,0,0.65)]"
      style={{ transform: "translateZ(0)", backfaceVisibility: "hidden" }}
    >
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 md:pl-24 md:pr-8">
        {/* Brand Logo & Active Section Badge */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="group flex items-center gap-3 transition-transform duration-300 active:scale-95"
            title="eBookMine — Read, Understand, Remember"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#4F46E5] via-[#6366F1] to-[#7C3AED] text-white shadow-[0_8px_20px_-4px_rgba(79,70,229,0.45),inset_0_1px_0_rgba(255,255,255,0.4)] ring-1 ring-white/30 transition-all duration-300 group-hover:rotate-3 group-hover:scale-105">
              <LogoIcon size={20} />
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white dark:ring-[#110e2e]" />
              </span>
            </div>

            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-2">
                <span className="bg-gradient-to-r from-[#3525cd] via-[#4F46E5] to-[#7C3AED] bg-clip-text text-lg sm:text-xl font-extrabold tracking-tight text-transparent dark:from-[#c3c0ff] dark:via-[#818cf8] dark:to-[#d2bbff]">
                  eBookMine
                </span>
                <span className="hidden items-center gap-1 rounded-full border border-indigo-500/20 bg-white/70 px-2.5 py-0.5 font-label text-[10px] font-semibold text-[#4F46E5] shadow-xs backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-[#c3c0ff] sm:inline-flex">
                  <SparklesIcon size={10} className="text-[#F59E0B]" />
                  <span>AI Workspace</span>
                </span>
              </div>
              <span className="hidden text-[11px] font-medium text-[#464555] dark:text-slate-300 sm:block">
                Personal eBook Library & Study Suite
              </span>
            </div>
          </Link>

          {/* Compact Mobile / Tablet Section Breadcrumb Pill */}
          <span className="glass-subtle inline-flex lg:hidden items-center gap-1.5 rounded-full px-2.5 py-0.5 font-label text-[10px] font-semibold text-[#1E1B4B] dark:text-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4F46E5]" />
            <span>{activeSection}</span>
          </span>
        </div>

        {/* Center Inline Navigation Pill Bar (Desktop) */}
        <nav
          aria-label="Header Quick Navigation"
          className="glass-subtle hidden lg:flex items-center gap-1 rounded-full p-1"
        >
          {topNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-all duration-200 ${
                  item.active
                    ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5),inset_0_1px_0_rgba(255,255,255,0.35)]"
                    : "text-[#464555] hover:bg-white/60 hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                <Icon
                  size={14}
                  className={
                    item.active
                      ? "text-white"
                      : "text-[#777587] dark:text-slate-400"
                  }
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Auth / Profile & Quick Admin Badge */}
        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <div className="glass-subtle flex items-center gap-2 rounded-full p-1 pl-1.5 pr-2">
              <Link
                href="/profile"
                aria-current={pathname === "/profile" ? "page" : undefined}
                className="group/user flex items-center gap-2 rounded-full pr-1 transition-opacity hover:opacity-95"
                title="View My Profile & Favorites"
              >
                {session?.user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.user.image}
                    alt={userName}
                    className="h-8 w-8 rounded-full object-cover ring-2 ring-[#4F46E5]/40 shadow-xs transition-transform duration-300 group-hover/user:scale-105"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-[#4F46E5] to-[#7C3AED] text-xs font-bold text-white shadow-xs transition-transform duration-300 group-hover/user:scale-105">
                    {userName[0]?.toUpperCase()}
                  </div>
                )}
                <div className="hidden flex-col sm:flex">
                  <span className="max-w-[115px] truncate text-xs font-bold text-[#1E1B4B] transition-colors group-hover/user:text-[#4F46E5] dark:text-slate-100 dark:group-hover/user:text-[#c3c0ff]">
                    {userName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-label text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Profile & Favs
                  </span>
                </div>
              </Link>

              {isOwner && (
                <>
                  <div className="hidden sm:block h-4 w-px bg-[#1E1B4B]/10 dark:bg-white/10" />
                  <Link
                    href="/admin"
                    aria-current={pathname === "/admin" ? "page" : undefined}
                    title="Admin Control Center"
                    aria-label="Admin Control Center"
                    className={`hidden sm:flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                      pathname === "/admin"
                        ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                        : "text-[#464555] hover:bg-white/70 hover:text-[#4F46E5] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-[#c3c0ff]"
                    }`}
                  >
                    <SettingsIcon size={15} />
                  </Link>
                </>
              )}

              <div className="h-4 w-px bg-[#1E1B4B]/10 dark:bg-white/10" />

              <button
                type="button"
                onClick={() => signOut()}
                className="group flex h-7 w-7 items-center justify-center rounded-full text-[#464555] transition-colors hover:bg-red-500/15 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-500/20 dark:hover:text-red-400"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOutIcon
                  size={15}
                  className="transition-transform duration-200 group-hover:scale-110"
                />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-4 py-2 font-label text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(79,70,229,0.5),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-300 hover:scale-105 hover:shadow-[0_12px_26px_-6px_rgba(79,70,229,0.6)] active:scale-95"
            >
              <UserIcon size={14} />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
