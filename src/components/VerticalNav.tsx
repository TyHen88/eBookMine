"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import anime from "animejs";
import ThemeToggle from "./ThemeToggle";
import AboutButton from "./AboutButton";
import {
  BookOpenIcon,
  FolderIcon,
  SettingsIcon,
  GridIcon,
  LayersIcon,
  TranslateIcon,
  TrophyIcon,
  UsersIcon,
  UserIcon,
} from "./ui/icons";

export default function VerticalNav() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const isAuthenticated = status === "authenticated";
  const isOwner =
    (session as any)?.isOwner === true ||
    (session?.user as any)?.role === "ADMIN";
  const [folderLink, setFolderLink] = useState<string | null>(null);

  // Refs for anime.js Bottom App Bar & Desktop Dock animations
  const bottomBarRef = useRef<HTMLElement>(null);
  const bottomLinksWrapRef = useRef<HTMLDivElement>(null);
  const bottomPillRef = useRef<HTMLDivElement>(null);
  const bottomItemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const bottomIconRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const desktopIconRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (status !== "authenticated" || !isOwner) return;
    fetch("/api/folder")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.webViewLink && setFolderLink(d.webViewLink))
      .catch(() => {});
  }, [status, isOwner]);

  const navItems = useMemo(
    () => [
      {
        href: "/",
        label: "Dashboard",
        icon: GridIcon,
        active: pathname === "/",
        iconClass: "text-brand-500 dark:text-brand-400",
      },
      {
        href: "/library",
        label: "Personal Library",
        icon: BookOpenIcon,
        active: pathname === "/library" || pathname?.startsWith("/book/"),
        iconClass: "text-indigo-500 dark:text-indigo-400",
      },
      {
        href: "/flashcards",
        label: "Flashcards Studio",
        icon: LayersIcon,
        active: pathname === "/flashcards",
        iconClass: "text-violet-500 dark:text-violet-400",
      },
      {
        href: "/challenges",
        label: "Reading Challenges",
        icon: TrophyIcon,
        active: pathname === "/challenges",
        iconClass: "text-amber-500 dark:text-amber-400",
      },
      {
        href: "/translate",
        label: "AI Translate",
        icon: TranslateIcon,
        active: pathname === "/translate",
        iconClass: "text-sky-500 dark:text-sky-400",
      },
      ...(isAuthenticated
        ? [
            {
              href: "/groups",
              label: "Reading Groups",
              icon: UsersIcon,
              active:
                pathname === "/groups" || pathname?.startsWith("/groups/"),
              iconClass: "text-emerald-500 dark:text-emerald-400",
            },
            {
              href: "/profile",
              label: "Profile & Favorites",
              icon: UserIcon,
              active: pathname === "/profile",
              iconClass: "text-purple-500 dark:text-purple-400",
            },
          ]
        : []),
    ],
    [pathname, isAuthenticated]
  );

  const bottomBarItems = useMemo(
    () => navItems.filter((item) => item.href !== "/profile").slice(0, 6),
    [navItems]
  );

  const activeBottomItem = useMemo(
    () => bottomBarItems.find((i) => i.active) || bottomBarItems[0],
    [bottomBarItems]
  );

  // 1. anime.js Entrance on Mount for Bottom App Bar
  useEffect(() => {
    if (!bottomBarRef.current) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    anime({
      targets: bottomBarRef.current,
      translateY: [24, 0],
      opacity: [0, 1],
      duration: 480,
      easing: "easeOutCubic",
    });
  }, []);

  // 2. anime.js Sliding Active Pill Indicator (Strictly centered X & Y inside bottomLinksWrapRef)
  useEffect(() => {
    const updateActiveIndicator = (animate = true) => {
      const wrapEl = bottomLinksWrapRef.current;
      const pillEl = bottomPillRef.current;
      const activeHref = activeBottomItem?.href;
      const targetLink = activeHref ? bottomItemRefs.current[activeHref] : null;

      if (!wrapEl || !pillEl || !targetLink) return;

      const wrapRect = wrapEl.getBoundingClientRect();
      const linkRect = targetLink.getBoundingClientRect();
      if (linkRect.width === 0) return;

      const pillSize = bottomBarItems.length >= 6 ? 38 : 42;
      const pillWidth = pillSize;
      const pillHeight = pillSize;
      const nextX = Math.round(
        linkRect.left - wrapRect.left + (linkRect.width - pillWidth) / 2
      );
      const nextY = Math.round((wrapRect.height - pillHeight) / 2);

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!animate || prefersReduced) {
        anime.set(pillEl, {
          translateX: nextX,
          translateY: nextY,
          width: pillWidth,
          height: pillHeight,
          opacity: 1,
        });
      } else {
        anime({
          targets: pillEl,
          translateX: nextX,
          translateY: nextY,
          width: pillWidth,
          height: pillHeight,
          opacity: 1,
          duration: 460,
          easing: "easeOutElastic(1, .72)",
        });
      }

      Object.entries(bottomIconRefs.current).forEach(([href, iconEl]) => {
        if (!iconEl) return;
        const isCurrent = href === activeHref;
        if (prefersReduced) {
          anime.set(iconEl, { scale: isCurrent ? 1.1 : 1 });
        } else {
          anime({
            targets: iconEl,
            scale: isCurrent ? 1.12 : 1,
            duration: isCurrent ? 380 : 220,
            easing: isCurrent ? "easeOutElastic(1, .6)" : "easeOutQuad",
          });
        }
      });
    };

    const raf = requestAnimationFrame(() => updateActiveIndicator(true));
    const onResize = () => updateActiveIndicator(false);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, [activeBottomItem, bottomBarItems.length]);

  const handleBottomTabPress = (href: string) => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const iconEl = bottomIconRefs.current[href];
    if (iconEl) {
      anime({
        targets: iconEl,
        scale: [
          { value: 0.82, duration: 75, easing: "easeInQuad" },
          { value: 1.2, duration: 150, easing: "easeOutQuad" },
          { value: 1.12, duration: 300, easing: "easeOutElastic(1, .5)" },
        ],
      });
    }
  };

  const handleDesktopIconHover = (href: string, entering: boolean) => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const el = desktopIconRefs.current[href];
    if (!el) return;
    anime({
      targets: el,
      scale: entering ? 1.15 : 1,
      rotate: entering ? [0, -8, 8, 0] : 0,
      duration: entering ? 400 : 220,
      easing: entering ? "easeOutElastic(1, .5)" : "easeOutQuad",
    });
  };

  if (pathname?.startsWith("/read/")) {
    return null;
  }

  return (
    <>
      {/* Desktop Floating Vertical Navigation Dock (Left side, Icon-only Liquid Glass Pill) */}
      <aside
        aria-label="Primary Sidebar Navigation"
        style={{
          transform: "translate(0, -50%) translateZ(0)",
          backfaceVisibility: "hidden",
        }}
        className="glass-dock fixed left-4 top-1/2 z-40 hidden flex-col items-center gap-2 rounded-full px-2 py-3 transition-colors duration-200 md:flex"
      >
        <nav aria-label="Workspace Sections" className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                aria-label={item.label}
                onMouseEnter={() => handleDesktopIconHover(item.href, true)}
                onMouseLeave={() => handleDesktopIconHover(item.href, false)}
                className={`group relative flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                  item.active
                    ? "bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5),inset_0_1px_0_rgba(255,255,255,0.4)]"
                    : "text-[#464555] hover:bg-white/65 hover:text-[#1E1B4B] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                <div
                  ref={(el) => {
                    desktopIconRefs.current[item.href] = el;
                  }}
                  className="flex items-center justify-center"
                >
                  <Icon
                    size={20}
                    className={item.active ? "text-white" : item.iconClass}
                  />
                </div>

                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-full ml-3.5 flex items-center whitespace-nowrap rounded-full border border-white/20 bg-[#1E1B4B]/90 px-3.5 py-1.5 font-label text-xs font-semibold text-white opacity-0 shadow-xl backdrop-blur-xl transition-all duration-150 -translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 dark:border-white/25 dark:bg-white/90 dark:text-[#1E1B4B]"
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {(folderLink || isOwner) && (
          <>
            <div className="h-px w-6 bg-[#1E1B4B]/10 dark:bg-white/15" />
            <div className="flex flex-col gap-1.5">
              {folderLink && isOwner && (
                <a
                  href={folderLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Cloud Library Folder"
                  className="group relative flex h-11 w-11 items-center justify-center rounded-full text-[#464555] transition-all duration-200 hover:bg-white/65 hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-[#c3c0ff]"
                >
                  <FolderIcon
                    size={20}
                    className="transition-transform duration-200 group-hover:scale-110"
                  />
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full ml-3.5 whitespace-nowrap rounded-full border border-white/20 bg-[#1E1B4B]/90 px-3.5 py-1.5 font-label text-xs font-semibold text-white opacity-0 shadow-xl backdrop-blur-xl transition-all duration-150 -translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 dark:border-white/25 dark:bg-white/90 dark:text-[#1E1B4B]"
                  >
                    Cloud Drive Folder
                  </span>
                </a>
              )}

              {isOwner && (
                <Link
                  href="/admin"
                  aria-current={pathname === "/admin" ? "page" : undefined}
                  aria-label="Admin Control Center"
                  onMouseEnter={() => handleDesktopIconHover("/admin", true)}
                  onMouseLeave={() => handleDesktopIconHover("/admin", false)}
                  className={`group relative flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                    pathname === "/admin"
                      ? "bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5),inset_0_1px_0_rgba(255,255,255,0.4)]"
                      : "text-[#464555] hover:bg-white/65 hover:text-[#4F46E5] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-[#c3c0ff]"
                  }`}
                >
                  <div
                    ref={(el) => {
                      desktopIconRefs.current["/admin"] = el;
                    }}
                    className="flex items-center justify-center"
                  >
                    <SettingsIcon size={20} />
                  </div>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full ml-3.5 whitespace-nowrap rounded-full border border-white/20 bg-[#1E1B4B]/90 px-3.5 py-1.5 font-label text-xs font-semibold text-white opacity-0 shadow-xl backdrop-blur-xl transition-all duration-150 -translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 dark:border-white/25 dark:bg-white/90 dark:text-[#1E1B4B]"
                  >
                    Admin Control Center
                  </span>
                </Link>
              )}
            </div>
          </>
        )}

        <div className="h-px w-6 bg-[#1E1B4B]/10 dark:bg-white/15" />

        <div className="flex flex-col items-center gap-1.5">
          <ThemeToggle />
          <AboutButton />
        </div>
      </aside>

      {/* Floating Liquid Glass Mobile Bottom Pill Dock — Perfectly Centered Sliding Pill */}
      <nav
        ref={bottomBarRef}
        aria-label="Mobile Bottom Navigation"
        style={{
          bottom: "max(1rem, env(safe-area-inset-bottom, 1rem))",
        }}
        className="glass-dock fixed left-4 right-4 sm:left-8 sm:right-8 z-40 mx-auto flex h-14 max-w-md items-center justify-between overflow-hidden rounded-full px-2 md:hidden"
      >
        {/* Navigation Links Container (Relative anchor for the sliding pill) */}
        <div
          ref={bottomLinksWrapRef}
          className="relative flex h-full flex-1 items-center justify-around"
        >
          {/* Single Clean anime.js Sliding Active Pill (Anchored at top: 0, left: 0) */}
          <div
            ref={bottomPillRef}
            aria-hidden="true"
            style={{ opacity: 0, left: 0, top: 0 }}
            className="pointer-events-none absolute rounded-full bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] shadow-[0_8px_20px_-4px_rgba(79,70,229,0.55),inset_0_1px_0_rgba(255,255,255,0.4)]"
          />

          {bottomBarItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                ref={(el) => {
                  bottomItemRefs.current[item.href] = el;
                }}
                onClick={() => handleBottomTabPress(item.href)}
                aria-current={item.active ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className="group relative z-10 flex h-11 flex-1 items-center justify-center rounded-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <div
                  ref={(el) => {
                    bottomIconRefs.current[item.href] = el;
                  }}
                  className="flex items-center justify-center"
                >
                  <Icon
                    size={20}
                    className={`transition-colors duration-200 ${
                      item.active
                        ? "text-white"
                        : `${item.iconClass} opacity-80 group-hover:opacity-100`
                    }`}
                  />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Clean Divider + Theme Toggle */}
        <div className="relative z-10 ml-1 flex h-8 items-center pl-2 border-l border-[#1E1B4B]/10 dark:border-white/15">
          <ThemeToggle />
        </div>
      </nav>
    </>
  );
}
