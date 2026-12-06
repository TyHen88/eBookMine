"use client";

import React from "react";
import Link from "next/link";
import { UsersIcon, FolderIcon, BookOpenIcon, LockIcon, CrownIcon } from "../ui/icons";

interface GroupCardProps {
  group: {
    id: string;
    name: string;
    description?: string | null;
    privacy: "PUBLIC" | "PRIVATE" | "SECRET";
    code: string;
    myRole?: string;
    owner?: { name?: string | null; email?: string | null; image?: string | null };
    members?: Array<{ user?: { id: string; name?: string | null; image?: string | null } }>;
    folders?: Array<{ id: string; name: string }>;
    books?: Array<{ book?: { id: string; title: string; coverUrl?: string | null } }>;
    _count?: { members: number; books: number; folders: number };
  };
  onJoin?: (groupId: string) => void;
  isDiscover?: boolean;
}

export default function GroupCard({ group, onJoin, isDiscover = false }: GroupCardProps) {
  const memberCount = group._count?.members || group.members?.length || 1;
  const bookCount = group._count?.books || group.books?.length || 0;
  const folderCount = group._count?.folders || group.folders?.length || 1;

  return (
    <div className="glass-card glass-card-hover group relative flex flex-col justify-between overflow-hidden rounded-[2rem] p-4 sm:p-5">
      {/* Top Banner Accent */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#F59E0B] opacity-80 group-hover:opacity-100 transition-opacity" />

      <div>
        {/* Header & Badges */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[10px] font-semibold tracking-wide uppercase ${
              group.privacy === "PUBLIC"
                ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300 ring-1 ring-emerald-500/20"
                : "bg-amber-400/18 text-[#684000] dark:bg-amber-400/18 dark:text-amber-300 ring-1 ring-amber-500/25"
            }`}
          >
            {group.privacy === "PUBLIC" ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Public
              </>
            ) : (
              <>
                <LockIcon size={9} />
                Private
              </>
            )}
          </span>

          {group.myRole && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-0.5 font-label text-[10px] font-semibold text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff] ring-1 ring-indigo-500/20">
              {group.myRole === "OWNER" && <CrownIcon size={9} className="text-[#F59E0B]" />}
              {group.myRole}
            </span>
          )}
        </div>

        {/* Group Title & Description */}
        <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white group-hover:text-[#4F46E5] dark:group-hover:text-[#c3c0ff] transition-colors line-clamp-1">
          {group.name}
        </h3>
        <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 line-clamp-1 sm:line-clamp-2 leading-relaxed">
          {group.description || "Reading group with shared books and folders."}
        </p>

        {/* Folders & Books Stats Pill */}
        <div className="mt-3 flex items-center gap-2.5 text-[11px] font-semibold text-[#464555] dark:text-slate-300">
          <div className="flex items-center gap-1">
            <FolderIcon size={12} className="text-[#4F46E5]" />
            <span>{folderCount} {folderCount === 1 ? "Folder" : "Folders"}</span>
          </div>
          <div className="h-2.5 w-px bg-[#1E1B4B]/12 dark:bg-white/15" />
          <div className="flex items-center gap-1">
            <BookOpenIcon size={12} className="text-[#7C3AED]" />
            <span>{bookCount} {bookCount === 1 ? "Book" : "Books"}</span>
          </div>
        </div>
      </div>

      {/* Footer Area */}
      <div className="glass-divider mt-3.5 pt-3 border-t flex items-center justify-between gap-2">
        {/* Members Avatars */}
        <div className="flex items-center gap-1.5">
          <UsersIcon size={12} className="text-[#777587] dark:text-slate-400" />
          <span className="font-label text-[11px] font-semibold text-[#1E1B4B] dark:text-slate-200">
            {memberCount} {memberCount === 1 ? "Member" : "Members"}
          </span>
        </div>

        {/* Action Button */}
        {isDiscover ? (
          <button
            onClick={() => onJoin && onJoin(group.id)}
            className="glass-subtle px-3.5 py-1.5 rounded-full font-label text-xs font-semibold text-[#4F46E5] hover:bg-white/85 dark:text-[#c3c0ff] dark:hover:bg-white/15 active:scale-95 transition-all"
          >
            Join
          </button>
        ) : (
          <Link
            href={`/groups/${group.id}`}
            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-sm transition-all hover:scale-105 active:scale-95"
          >
            <span>Open</span>
          </Link>
        )}
      </div>
    </div>
  );
}
