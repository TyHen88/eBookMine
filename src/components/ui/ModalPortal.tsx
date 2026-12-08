"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalPortalProps {
  open: boolean;
  onClose?: () => void;
  ariaLabel?: string;
  maxWidthClass?: string;
  children: ReactNode;
}

/**
 * Full-viewport Liquid Glass modal rendered into `document.body` via React Portal.
 * Escapes any ancestor `transform` / `animate-fade-in` containing blocks so the
 * backdrop always covers the entire screen (including Header, VerticalNav & AI Bot).
 */
export function ModalPortal({
  open,
  onClose,
  ariaLabel = "Dialog",
  maxWidthClass = "max-w-lg",
  children,
}: ModalPortalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0b091e]/65 p-4 sm:p-6 backdrop-blur-md animate-fade-in"
    >
      <div
        className={`glass-modal relative w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-[1.75rem] p-5 sm:p-6 text-[#1E1B4B] dark:text-[#f3eeff]`}
      >
        {/* Subtle prismatic top specular highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#4F46E5]/70 to-transparent"
        />
        {children}
      </div>
    </div>,
    document.body
  );
}
