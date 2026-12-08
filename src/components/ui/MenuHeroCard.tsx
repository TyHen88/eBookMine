import type { ReactNode } from "react";

export type MenuHeroTheme =
  | "indigo"
  | "blue"
  | "violet"
  | "amber"
  | "sky"
  | "emerald"
  | "rose";

const THEME_CONFIG: Record<
  MenuHeroTheme,
  {
    topEdge: string;
    orbPrimary: string;
    orbSecondary: string;
    emblem: string;
    eyebrowPill: string;
    eyebrowDot: string;
  }
> = {
  indigo: {
    topEdge: "from-transparent via-[#4F46E5] to-transparent",
    orbPrimary: "bg-[#4F46E5]/18 dark:bg-[#6366F1]/24",
    orbSecondary: "bg-[#7C3AED]/14 dark:bg-[#8B5CF6]/18",
    emblem:
      "from-[#4F46E5] via-[#6366F1] to-[#7C3AED] shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5)]",
    eyebrowPill:
      "bg-indigo-500/10 text-[#4F46E5] ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-[#c3c0ff] dark:ring-indigo-300/25",
    eyebrowDot: "bg-[#4F46E5] dark:bg-[#818cf8]",
  },
  blue: {
    topEdge: "from-transparent via-blue-500 to-transparent",
    orbPrimary: "bg-blue-500/16 dark:bg-blue-500/22",
    orbSecondary: "bg-indigo-500/14 dark:bg-cyan-400/16",
    emblem:
      "from-blue-600 via-indigo-600 to-sky-500 shadow-[0_8px_20px_-4px_rgba(37,99,235,0.48)]",
    eyebrowPill:
      "bg-blue-500/10 text-blue-700 ring-blue-500/20 dark:bg-blue-400/15 dark:text-blue-200 dark:ring-blue-300/25",
    eyebrowDot: "bg-blue-500 dark:bg-sky-400",
  },
  violet: {
    topEdge: "from-transparent via-[#7C3AED] to-transparent",
    orbPrimary: "bg-violet-500/18 dark:bg-violet-500/24",
    orbSecondary: "bg-fuchsia-500/12 dark:bg-fuchsia-500/18",
    emblem:
      "from-[#7C3AED] via-purple-600 to-fuchsia-500 shadow-[0_8px_20px_-4px_rgba(124,58,237,0.5)]",
    eyebrowPill:
      "bg-violet-500/10 text-[#7C3AED] ring-violet-500/20 dark:bg-violet-400/15 dark:text-[#d2bbff] dark:ring-violet-300/25",
    eyebrowDot: "bg-[#7C3AED] dark:bg-fuchsia-400",
  },
  amber: {
    topEdge: "from-transparent via-[#F59E0B] to-transparent",
    orbPrimary: "bg-amber-400/20 dark:bg-amber-500/22",
    orbSecondary: "bg-indigo-500/12 dark:bg-orange-500/16",
    emblem:
      "from-amber-500 via-[#F59E0B] to-orange-500 shadow-[0_8px_20px_-4px_rgba(245,158,11,0.48)]",
    eyebrowPill:
      "bg-amber-400/15 text-amber-800 ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-300/25",
    eyebrowDot: "bg-[#F59E0B] dark:bg-amber-300",
  },
  sky: {
    topEdge: "from-transparent via-sky-500 to-transparent",
    orbPrimary: "bg-sky-400/18 dark:bg-sky-500/22",
    orbSecondary: "bg-emerald-400/14 dark:bg-teal-400/16",
    emblem:
      "from-sky-500 via-blue-600 to-teal-500 shadow-[0_8px_20px_-4px_rgba(14,165,233,0.48)]",
    eyebrowPill:
      "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:bg-sky-400/15 dark:text-sky-200 dark:ring-sky-300/25",
    eyebrowDot: "bg-sky-500 dark:bg-sky-300",
  },
  emerald: {
    topEdge: "from-transparent via-emerald-500 to-transparent",
    orbPrimary: "bg-emerald-400/18 dark:bg-emerald-500/22",
    orbSecondary: "bg-teal-400/14 dark:bg-indigo-500/16",
    emblem:
      "from-emerald-500 via-teal-500 to-cyan-600 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.48)]",
    eyebrowPill:
      "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-200 dark:ring-emerald-300/25",
    eyebrowDot: "bg-emerald-500 dark:bg-emerald-300",
  },
  rose: {
    topEdge: "from-transparent via-rose-500 to-transparent",
    orbPrimary: "bg-rose-400/16 dark:bg-rose-500/22",
    orbSecondary: "bg-violet-500/14 dark:bg-indigo-500/18",
    emblem:
      "from-rose-500 via-pink-600 to-violet-600 shadow-[0_8px_20px_-4px_rgba(244,63,94,0.45)]",
    eyebrowPill:
      "bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:bg-rose-400/15 dark:text-rose-200 dark:ring-rose-300/25",
    eyebrowDot: "bg-rose-500 dark:bg-rose-300",
  },
};

export interface MenuHeroCardProps {
  theme?: MenuHeroTheme;
  icon?: ReactNode;
  eyebrow?: ReactNode;
  badges?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  rightSlot?: ReactNode;
  footer?: ReactNode;
  layout?: "inline" | "split";
  className?: string;
}

/**
 * Compact Architectural Liquid Glass Menu Card shared across all top-level pages.
 * Slim vertical footprint with frosted glass, chromatic top hairline, subtle aurora
 * glow, and a floating squircle icon emblem.
 */
export function MenuHeroCard({
  theme = "indigo",
  icon,
  eyebrow,
  badges,
  title,
  description,
  actions,
  rightSlot,
  footer,
  layout = "inline",
  className = "",
}: MenuHeroCardProps) {
  const t = THEME_CONFIG[theme];

  return (
    <section
      className={`glass-menu-banner relative overflow-hidden rounded-2xl sm:rounded-[1.5rem] px-4 py-3.5 sm:px-5 sm:py-4 text-[#1E1B4B] dark:text-white ${className}`}
    >
      {/* Prismatic top hairline highlight */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r ${t.topEdge} opacity-90`}
      />

      {/* Restrained ambient aurora orbs */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full blur-3xl ${t.orbPrimary}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-16 left-1/4 h-36 w-36 rounded-full blur-3xl ${t.orbSecondary}`}
      />

      {/* Main Compact Row */}
      <div
        className={
          layout === "split"
            ? "relative z-10 grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:items-center"
            : "relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        }
      >
        <div
          className={
            layout === "split"
              ? "lg:col-span-7 xl:col-span-8 flex items-start gap-3 min-w-0"
              : "flex items-start sm:items-center gap-3 min-w-0 flex-1"
          }
        >
          {/* Compact Floating Glass Icon Emblem */}
          {icon && (
            <div
              className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white ring-1 ring-white/40 ${t.emblem}`}
            >
              {icon}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="text-base sm:text-xl font-extrabold tracking-[-0.02em] text-[#1E1B4B] dark:text-white leading-tight">
                {title}
              </h1>
              {eyebrow && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[10px] font-semibold ring-1 ring-inset backdrop-blur-md ${t.eyebrowPill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${t.eyebrowDot}`} />
                  <span>{eyebrow}</span>
                </span>
              )}
              {badges}
            </div>

            {description && (
              <p className="max-w-2xl text-xs text-[#464555] dark:text-slate-300 leading-snug line-clamp-2 sm:line-clamp-1">
                {description}
              </p>
            )}

            {actions && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {actions}
              </div>
            )}
          </div>
        </div>

        {rightSlot && (
          <div
            className={
              layout === "split"
                ? "lg:col-span-5 xl:col-span-4 min-w-0"
                : "flex flex-wrap items-center gap-2 shrink-0"
            }
          >
            {rightSlot}
          </div>
        )}
      </div>

      {footer && (
        <div className="glass-divider relative z-10 mt-3.5 border-t pt-3">
          {footer}
        </div>
      )}
    </section>
  );
}
