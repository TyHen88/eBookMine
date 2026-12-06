"use client";

import { useEffect, useState } from "react";
import { ChevronUpIcon } from "./ui/icons";

/**
 * Floating "back to top" button. Appears after the page is scrolled down past
 * a threshold and smoothly scrolls the window back to the top when clicked.
 */
export default function ScrollToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!show) return null;

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Scroll to top"
      title="Back to top"
      className="fixed bottom-24 right-4 sm:bottom-28 sm:right-6 md:bottom-8 md:right-8 z-30 flex h-10 w-10 md:h-11 md:w-11 animate-pop-in items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_12px_28px_-6px_rgba(79,70,229,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] ring-1 ring-white/40 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_-6px_rgba(79,70,229,0.65)] active:scale-95"
    >
      <ChevronUpIcon size={20} />
    </button>
  );
}
