"use client";

import React from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  SparklesIcon,
  PanelLeftIcon,
  BookOpenIcon,
  SearchIcon,
  BookmarkIcon,
  FileTextIcon,
  MarqueeIcon,
  ClockIcon,
} from "@/components/ui/icons";
import { DocumentTab } from "./context/ReaderTabContext";

interface MobileReadingDockProps {
  tab: DocumentTab;
  currentPage: number;
  numPages: number;
  theme: "light" | "dark" | "sepia";
  tabsCount: number;
  sidebarOpen: boolean;
  aiDrawerOpen: boolean;
  timerOpen?: boolean;
  isBookmarked?: boolean;
  isAreaSelectMode?: boolean;
  onPrevPage: () => void;
  onNextPage: () => void;
  onJumpPageClick: () => void;
  onToggleSidebar: () => void;
  onToggleAiDrawer: () => void;
  onOpenTabsSheet: () => void;
  onToggleSearch: () => void;
  onToggleTimer?: () => void;
  onToggleAreaSelect?: () => void;
  onToggleBookmark?: () => void;
  onAddNote?: () => void;
}

export default function MobileReadingDock({
  tab,
  currentPage,
  numPages,
  theme,
  tabsCount,
  sidebarOpen,
  aiDrawerOpen,
  timerOpen,
  isBookmarked,
  isAreaSelectMode,
  onPrevPage,
  onNextPage,
  onJumpPageClick,
  onToggleSidebar,
  onToggleAiDrawer,
  onOpenTabsSheet,
  onToggleSearch,
  onToggleTimer,
  onToggleAreaSelect,
  onToggleBookmark,
  onAddNote,
}: MobileReadingDockProps) {
  const bgStyle =
    theme === "sepia"
      ? "bg-[#f4ecd8]/95 border-[#d8cdb4] text-[#433422] shadow-2xl"
      : theme === "dark"
      ? "bg-[#110e2e]/78 border-white/16 text-white shadow-[0_18px_44px_-8px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.16)]"
      : "bg-white/74 border-white/72 text-[#1E1B4B] shadow-[0_16px_40px_-8px_rgba(79,70,229,0.22),inset_0_1px_0_rgba(255,255,255,0.92)]";

  return (
    <div className="fixed bottom-4 inset-x-3 z-40 flex items-center justify-center pointer-events-none md:hidden animate-slideUp select-none">
      <div className={`pointer-events-auto flex w-full max-w-sm items-center justify-between rounded-full border p-1.5 backdrop-blur-[28px] saturate-[180%] transition-all duration-200 ${bgStyle}`}>
        {/* Page Step Buttons */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={onPrevPage}
            disabled={currentPage <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-black/5 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-white/10 active:scale-95 transition"
            aria-label="Previous Page"
          >
            <ChevronLeftIcon size={16} />
          </button>

          {/* Current Page Pill (Tap to Jump) */}
          <button
            type="button"
            onClick={onJumpPageClick}
            className="flex items-center gap-1 rounded-xl bg-black/5 px-2 py-1 text-xs font-bold dark:bg-white/10 active:scale-95 transition"
            title="Jump to page"
          >
            <span>{currentPage}</span>
            <span className="text-[10px] text-slate-400">/ {numPages || "…"}</span>
          </button>

          <button
            type="button"
            onClick={onNextPage}
            disabled={currentPage >= (numPages || 1)}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-black/5 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-white/10 active:scale-95 transition"
            aria-label="Next Page"
          >
            <ChevronRightIcon size={16} />
          </button>
        </div>

        {/* Separator */}
        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" />

        {/* Quick Tools */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Area Selection Tool */}
          {onToggleAreaSelect && (
            <button
              type="button"
              onClick={onToggleAreaSelect}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95 ${
                isAreaSelectMode
                  ? "bg-brand-600 text-white shadow-sm ring-1 ring-brand-400"
                  : "text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
              }`}
              title={isAreaSelectMode ? "Cancel Area Select" : "Area Selection Tool"}
              aria-label="Area Selection Tool"
            >
              <MarqueeIcon size={15} />
            </button>
          )}

          {/* TOC / Sidebar Toggle */}
          <button
            type="button"
            onClick={onToggleSidebar}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95 ${
              sidebarOpen
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
            }`}
            title="Table of Contents & Notes"
          >
            <PanelLeftIcon size={15} />
          </button>

          {/* Bookmark Current Page */}
          <button
            type="button"
            onClick={onToggleBookmark}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95 ${
              isBookmarked
                ? "bg-amber-500 text-white shadow-sm scale-105"
                : "text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
            }`}
            title={isBookmarked ? `Remove bookmark from Page ${currentPage}` : `Bookmark Page ${currentPage}`}
          >
            <BookmarkIcon size={15} filled={isBookmarked} />
          </button>

          {/* Add Margin Note */}
          {onAddNote && (
            <button
              type="button"
              onClick={onAddNote}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10 active:scale-95 transition"
              title={`Add Note for Page ${currentPage}`}
            >
              <FileTextIcon size={15} />
            </button>
          )}

          {/* Reading Timer Toggle */}
          {onToggleTimer && (
            <button
              type="button"
              onClick={onToggleTimer}
              className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-95 ${
                timerOpen
                  ? "bg-brand-600 text-white shadow-sm ring-1 ring-brand-400"
                  : "text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
              }`}
              title="Reading Timer"
              aria-label="Reading Timer"
            >
              <ClockIcon size={15} />
              {timerOpen && (
                <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-500" />
                </span>
              )}
            </button>
          )}

          {/* AI Assistant Toggle */}
          <button
            type="button"
            onClick={onToggleAiDrawer}
            className={`flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-bold transition active:scale-95 ${
              aiDrawerOpen
                ? "bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-500/30"
                : "bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 dark:bg-brand-400/10 dark:text-brand-300"
            }`}
            title="AI Study Tutor"
          >
            <SparklesIcon size={13} />
            <span className="text-[11px]">AI</span>
          </button>
        </div>
      </div>
    </div>
  );
}
