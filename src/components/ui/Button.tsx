import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";

/**
 * The app's single button vocabulary. `buttonClass()` is the source of truth —
 * `<Button>`/`<IconButton>` wrap it for `<button>`s, and links (`<Link>`/`<a>`)
 * reuse the same class string so a link and a button look identical.
 */
export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "hero"
  | "glass";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-label font-semibold whitespace-nowrap transition-all duration-200 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]/50 focus-visible:ring-offset-2 " +
  "focus-visible:ring-offset-[#fcf8ff] dark:focus-visible:ring-offset-[#0b091e] " +
  "disabled:pointer-events-none disabled:opacity-50 active:scale-[.97]";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white " +
    "shadow-[0_8px_22px_-6px_rgba(79,70,229,0.5),inset_0_1px_0_rgba(255,255,255,0.35)] " +
    "hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-6px_rgba(79,70,229,0.6),inset_0_1px_0_rgba(255,255,255,0.45)]",
  secondary:
    "border border-white/65 bg-white/65 text-[#1E1B4B] ring-1 ring-indigo-500/12 backdrop-blur-xl " +
    "shadow-[0_4px_16px_-4px_rgba(79,70,229,0.12),inset_0_1px_0_rgba(255,255,255,0.85)] " +
    "hover:bg-white/85 hover:text-[#4F46E5] hover:ring-indigo-500/25 " +
    "dark:border-white/15 dark:bg-white/10 dark:text-[#f3eeff] dark:ring-white/10 " +
    "dark:shadow-[0_4px_16px_-4px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)] " +
    "dark:hover:bg-white/15 dark:hover:text-white",
  ghost:
    "text-[#464555] hover:bg-white/65 hover:text-[#4F46E5] " +
    "dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
  danger:
    "bg-[#ba1a1a] text-white shadow-[0_6px_18px_-4px_rgba(186,26,26,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] " +
    "hover:bg-red-600 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-4px_rgba(186,26,26,0.55)]",
  hero:
    "bg-white text-[#4F46E5] shadow-[0_8px_24px_-6px_rgba(15,0,105,0.28),inset_0_1px_0_rgba(255,255,255,0.95)] " +
    "hover:bg-[#eef2ff] hover:-translate-y-0.5",
  glass:
    "border border-white/30 bg-white/20 text-white backdrop-blur-md " +
    "shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] hover:bg-white/30 hover:-translate-y-0.5",
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
  icon: "h-9 w-9",
  "icon-sm": "h-8 w-8",
};

export function buttonClass(opts?: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const { variant = "primary", size = "md", className = "" } = opts ?? {};
  return [base, variants[variant], sizes[size], className]
    .filter(Boolean)
    .join(" ");
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant, size, className, type = "button", disabled, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={buttonClass({ variant, size, className })}
      disabled={disabled ? true : undefined}
      {...props}
    />
  )
);
Button.displayName = "Button";

/** Square, icon-only button. Defaults to the ghost variant. Pass `aria-label`. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonProps & { size?: Extract<ButtonSize, "icon" | "icon-sm"> }
>(({ variant = "ghost", size = "icon", className, type = "button", disabled, ...props }, ref) => (
  <button
    ref={ref}
    type={type}
    className={buttonClass({ variant, size, className })}
    disabled={disabled ? true : undefined}
    {...props}
  />
));
IconButton.displayName = "IconButton";
