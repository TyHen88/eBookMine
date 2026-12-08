import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  ReactNode,
} from "react";
import { SearchIcon } from "./icons";

export * from "./icons";
export * from "./Button";
export * from "./MenuHeroCard";
export * from "./ModalPortal";
export { default as AiMarkdownView, formatInlineText } from "./AiMarkdownView";

/** Shared control surface (inputs, selects) — frosted Liquid Glass capsule. */
const controlBase =
  "glass-input w-full rounded-2xl px-4 py-2.5 text-sm " +
  "placeholder:text-[#777587] dark:placeholder:text-slate-400 outline-none";

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${controlBase} ${className}`} {...props} />;
}

/** Input with a leading search glyph — used by every library search box. */
export function SearchInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative flex-1">
      <SearchIcon
        size={18}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777587] dark:text-slate-400"
      />
      <Input className="pl-11" {...props} />
    </div>
  );
}

export function Select({
  className = "",
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`${controlBase} cursor-pointer py-2.5 pr-9 font-medium ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

/** A frosted glass pill used for tags (brand/amber tone) and categories (neutral tone). */
export function Chip({
  children,
  tone = "brand",
  className = "",
}: {
  children: ReactNode;
  tone?: "brand" | "neutral" | "amber";
  className?: string;
}) {
  const tones = {
    brand:
      "bg-indigo-500/10 text-[#3525cd] ring-1 ring-inset ring-indigo-500/20 backdrop-blur-md dark:bg-indigo-400/15 dark:text-[#c3c0ff] dark:ring-indigo-300/25",
    neutral:
      "bg-white/60 text-[#464555] ring-1 ring-inset ring-indigo-500/12 backdrop-blur-md dark:bg-white/10 dark:text-slate-200 dark:ring-white/15",
    amber:
      "bg-amber-400/15 text-[#684000] ring-1 ring-inset ring-amber-500/25 backdrop-blur-md dark:bg-amber-400/15 dark:text-amber-200 dark:ring-amber-300/25",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}



/** Multi-Ring Orbital Glowing Spinner component. */
export function Spinner({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dim =
    size === "lg" ? "h-10 w-10" : size === "sm" ? "h-5 w-5" : "h-7 w-7";
  const borderW = size === "lg" ? "border-3" : "border-2";

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer ambient glow ring */}
      <div
        className={`${dim} animate-spin rounded-full ${borderW} border-indigo-500/20 border-t-[#4F46E5] border-r-[#7C3AED] shadow-md shadow-indigo-500/25`}
        role="status"
        aria-label="Loading"
      />
      {/* Inner counter-rotating ring */}
      {size !== "sm" && (
        <div
          className="absolute h-4 w-4 animate-reverse-spin rounded-full border border-amber-400/40 border-b-[#F59E0B]"
        />
      )}
    </div>
  );
}

/** Modern glowing dual-ring book loader with frosted glass icon badge. */
export function BookLoader({ label = "Loading eBooks & AI..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center p-6 space-y-3 text-center">
      <div className="relative flex h-14 w-14 items-center justify-center">
        {/* Outer glowing spinning ring */}
        <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20 border-t-[#4F46E5] border-r-[#7C3AED] animate-spin" />
        {/* Center icon badge */}
        <div className="glass-card flex h-9 w-9 items-center justify-center rounded-2xl text-[#4F46E5] dark:text-[#c3c0ff]">
          <svg className="h-4 w-4 animate-bounce" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </div>
      </div>
      <p className="font-label text-xs font-semibold text-[#1E1B4B] dark:text-slate-200 tracking-tight">
        {label}
      </p>
    </div>
  );
}

/** Liquid Glass book card skeleton matching BookCard grid & list geometry 1:1. */
const TITLE_WIDTHS = ["w-[86%]", "w-[74%]", "w-[92%]"];

export function SkeletonCard({
  index = 0,
  view = "grid",
}: {
  index?: number;
  view?: "grid" | "list";
}) {
  const delayStyle = {
    "--shimmer-delay": `${(index % 6) * 110}ms`,
  } as React.CSSProperties;

  if (view === "list") {
    return (
      <div
        aria-hidden="true"
        style={delayStyle}
        className="glass-card glass-shimmer relative flex items-center gap-3 sm:gap-4 overflow-hidden rounded-[2rem] p-3.5"
      >
        {/* Thumbnail placeholder with subtle spine depth */}
        <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500/[0.10] via-violet-500/[0.06] to-white/40 dark:from-indigo-400/[0.15] dark:via-violet-400/[0.08] dark:to-white/[0.03] ring-1 ring-white/50 dark:ring-white/10">
          <div className="absolute inset-y-0 left-0 w-2 bg-indigo-500/[0.08] dark:bg-white/[0.06]" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 space-y-2 pr-2">
            <div
              className={`h-4 ${TITLE_WIDTHS[index % 3]} rounded-full bg-indigo-500/12 dark:bg-white/12`}
            />
            <div className="h-3 w-40 max-w-[60%] rounded-full bg-indigo-500/[0.08] dark:bg-white/[0.08]" />
            <div className="flex items-center gap-1.5 pt-0.5">
              <div className="h-5 w-16 rounded-full bg-indigo-500/[0.08] dark:bg-white/[0.08]" />
              <div className="h-5 w-20 rounded-full bg-indigo-500/[0.08] dark:bg-white/[0.08]" />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pt-1 sm:pt-0">
            <div className="h-8 w-28 rounded-full bg-indigo-500/12 dark:bg-white/12" />
            <div className="h-8 w-8 rounded-full bg-indigo-500/[0.08] dark:bg-white/[0.08]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      style={delayStyle}
      className="glass-card glass-shimmer relative flex flex-col overflow-hidden rounded-[1.5rem]"
    >
      {/* Frosted Book Cover Area (aspect-[3/4] matching BookCard) */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-br from-indigo-500/[0.09] via-violet-500/[0.06] to-white/40 dark:from-indigo-400/[0.14] dark:via-violet-400/[0.08] dark:to-white/[0.03]">
        {/* Subtle left book-spine depth strip */}
        <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-indigo-500/[0.10] to-transparent dark:from-white/[0.08]" />

        {/* Faint centered open-book silhouette */}
        <div className="flex h-full w-full items-center justify-center">
          <svg
            className="h-9 w-9 text-[#4F46E5] opacity-25 dark:text-[#c3c0ff]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
        </div>

        {/* Top-right circular favorite orb placeholder */}
        <div className="absolute right-2 top-2 h-7 w-7 rounded-full border border-white/50 bg-white/50 backdrop-blur-md dark:border-white/15 dark:bg-white/10" />

        {/* Bottom thin progress-track bar */}
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-indigo-500/12 dark:bg-white/10" />
      </div>

      {/* Card Body matching BookCard p-2.5 sm:p-3 */}
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <div
          className={`h-3.5 ${TITLE_WIDTHS[index % 3]} rounded-full bg-indigo-500/12 dark:bg-white/12`}
        />
        <div className="mt-1.5 h-2.5 w-[56%] rounded-full bg-indigo-500/[0.08] dark:bg-white/[0.08]" />

        {/* Category chip + percentage pill row */}
        <div className="mt-2.5 flex items-center justify-between gap-1">
          <div className="h-4 w-16 rounded-full bg-indigo-500/[0.09] dark:bg-white/[0.09]" />
          <div className="h-3.5 w-8 rounded-full bg-indigo-500/[0.08] dark:bg-white/[0.08]" />
        </div>

        {/* Bottom full-pill CTA button placeholder */}
        <div className="mt-auto pt-2.5">
          <div className="h-7 w-full rounded-full bg-indigo-500/12 dark:bg-white/12" />
        </div>
      </div>
    </div>
  );
}

/** Responsive Liquid Glass book skeleton grid or list matching Library/PublicLibrary layout. */
export function BookSkeletonGrid({
  count = 12,
  view = "grid",
  className = "",
}: {
  count?: number;
  view?: "grid" | "list";
  className?: string;
}) {
  return (
    <div
      className={`${
        view === "grid"
          ? "grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 sm:gap-4"
          : "space-y-3"
      } ${className}`}
    >
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} index={i} view={view} />
      ))}
    </div>
  );
}
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="glass-subtle inline-flex rounded-full p-1">
      {options.map((o) => {
        const active = o.value === value;
        const isTextLabel = typeof o.label === "string";
        return (
          <button
            key={o.value}
            type="button"
            title={o.title}
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex h-8 items-center justify-center rounded-full font-label transition-all duration-200 ${
              isTextLabel ? "px-3.5 text-xs font-semibold" : "w-9"
            } ${
              active
                ? "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.5),inset_0_1px_0_rgba(255,255,255,0.35)]"
                : "text-[#464555] hover:text-[#4F46E5] dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

