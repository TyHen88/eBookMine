"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Header from "@/components/Header";
import GroupCard from "@/components/groups/GroupCard";
import CreateGroupModal from "@/components/groups/CreateGroupModal";
import JoinGroupModal from "@/components/groups/JoinGroupModal";
import { MenuHeroCard } from "@/components/ui";
import {
  UsersIcon,
  PlusIcon,
  UserPlusIcon,
  SearchIcon,
  BookOpenIcon,
  SparklesIcon,
} from "@/components/ui/icons";

export default function GroupsPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [activeTab, setActiveTab] = useState<"my-groups" | "discover">("my-groups");
  const [myGroups, setMyGroups] = useState<any[]>([]);
  const [publicGroups, setPublicGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);

  const fetchGroups = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/groups");
      if (res.ok) {
        const data = await res.json();
        setMyGroups(data.myGroups || []);
        setPublicGroups(data.publicGroups || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, [status]);

  const handleJoinPublic = async (groupId: string) => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "JOIN" }),
      });
      if (res.ok) {
        router.push(`/groups/${groupId}`);
      }
    } catch {
      // ignore
    }
  };

  const filteredMyGroups = myGroups.filter((g) =>
    g.name?.toLowerCase().includes(search.toLowerCase()) ||
    g.description?.toLowerCase().includes(search.toLowerCase())
  );

  const filteredPublicGroups = publicGroups.filter((g) =>
    g.name?.toLowerCase().includes(search.toLowerCase()) ||
    g.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <Header />

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
        {/* Compact Reading Groups Menu Banner */}
        <MenuHeroCard
          theme="emerald"
          icon={<UsersIcon size={19} />}
          title="Reading Groups"
          eyebrow={`${myGroups.length} My Groups`}
          badges={
            <span className="glass-subtle rounded-full px-2.5 py-0.5 font-label text-[10px] font-medium text-[#464555] dark:text-slate-300">
              {publicGroups.length} Public
            </span>
          }
          description="Create study clubs with friends, organize books into shared folders, and collaborate together."
          rightSlot={
            <>
              <button
                type="button"
                onClick={() => setIsJoinOpen(true)}
                className="glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-label text-xs font-semibold text-[#1E1B4B] transition-all hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/12 active:scale-95"
              >
                <UserPlusIcon size={13} />
                <span>Join Code</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 py-2 font-label text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.5)] transition-all hover:opacity-95 active:scale-95"
              >
                <PlusIcon size={13} />
                <span>Create Group</span>
              </button>
            </>
          }
        />

        {/* Navigation Tabs & Search Command Bar */}
        <div className="glass-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-[2rem] p-3.5 sm:p-4">
          <div className="glass-subtle flex items-center gap-1 p-1 rounded-full self-start">
            <button
              type="button"
              onClick={() => setActiveTab("my-groups")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-xs font-semibold transition-all ${
                activeTab === "my-groups"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] dark:text-slate-300 hover:text-[#1E1B4B] dark:hover:text-white"
              }`}
            >
              <UsersIcon size={13} />
              <span>My Groups ({myGroups.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("discover")}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full font-label text-xs font-semibold transition-all ${
                activeTab === "discover"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm"
                  : "text-[#464555] dark:text-slate-300 hover:text-[#1E1B4B] dark:hover:text-white"
              }`}
            >
              <BookOpenIcon size={13} />
              <span>Discover Public ({publicGroups.length})</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              placeholder="Search groups by name or topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input w-full rounded-2xl pl-9 pr-3 py-2 text-xs font-medium outline-none placeholder:text-[#777587] dark:placeholder:text-slate-400"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777587] dark:text-slate-400">
              <SearchIcon size={14} />
            </span>
          </div>
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="glass-card h-52 rounded-[2rem] p-5 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === "my-groups" ? (
          filteredMyGroups.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMyGroups.map((group) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>
          ) : (
            <div className="glass-card flex flex-col items-center justify-center rounded-[2rem] p-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/12 text-[#4F46E5] dark:bg-indigo-400/18 dark:text-[#c3c0ff] mb-4">
                <UsersIcon size={32} />
              </div>
              <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                {status === "unauthenticated" ? "Sign in to Access Reading Groups" : "No Reading Groups Yet"}
              </h3>
              <p className="mt-1 text-xs text-[#464555] dark:text-slate-300 max-w-sm">
                {status === "unauthenticated"
                  ? "Please sign in with your account to create reading groups, organize folders, and read books with friends."
                  : "Create your first reading group or join one with an invite code to share and read books with friends."}
              </p>
              <div className="mt-6 flex items-center gap-3">
                {status === "unauthenticated" ? (
                  <Link
                    href="/login"
                    className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-md hover:scale-105 transition-all"
                  >
                    Sign In Now
                  </Link>
                ) : (
                  <>
                    <button
                      onClick={() => setIsJoinOpen(true)}
                      className="glass-subtle px-4 py-2 rounded-full font-label text-xs font-semibold text-[#1E1B4B] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-white/15"
                    >
                      Join with Code
                    </button>
                    <button
                      onClick={() => setIsCreateOpen(true)}
                      className="px-5 py-2 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] font-label text-xs font-semibold text-white shadow-md hover:-translate-y-0.5 transition-all"
                    >
                      Create Group
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        ) : (
          filteredPublicGroups.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredPublicGroups.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  isDiscover={true}
                  onJoin={handleJoinPublic}
                />
              ))}
            </div>
          ) : (
            <div className="glass-card flex flex-col items-center justify-center rounded-[2rem] p-12 text-center">
              <BookOpenIcon size={32} className="text-[#777587] mb-3" />
              <h3 className="text-base font-bold text-[#1E1B4B] dark:text-white">
                No Public Groups Discovered
              </h3>
              <p className="mt-1 text-xs text-[#464555] dark:text-slate-300">
                Be the first to create a public reading group!
              </p>
            </div>
          )
        )}
      </main>

      {/* Modals */}
      <CreateGroupModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={(group) => {
          fetchGroups();
          router.push(`/groups/${group.id}`);
        }}
      />

      <JoinGroupModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        onSuccess={(groupId) => {
          fetchGroups();
          router.push(`/groups/${groupId}`);
        }}
      />
    </div>
  );
}
