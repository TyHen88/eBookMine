"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckIcon, AlertTriangleIcon, InfoIcon, XIcon } from "./icons";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Notification Container - Top Center */}
      <div className="fixed top-14 sm:top-5 inset-x-0 mx-auto z-50 flex flex-col items-center gap-2 max-w-sm sm:max-w-md w-full pointer-events-none px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`glass-dock pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-full transition-all duration-300 animate-fade-in-down max-w-full text-[#1E1B4B] dark:text-white ${
              toast.type === "success"
                ? "ring-1 ring-emerald-500/35"
                : toast.type === "error"
                ? "ring-1 ring-rose-500/40"
                : "ring-1 ring-indigo-500/30"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  toast.type === "success"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : toast.type === "error"
                    ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    : "bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300"
                }`}
              >
                {toast.type === "success" ? (
                  <CheckIcon size={14} />
                ) : toast.type === "error" ? (
                  <AlertTriangleIcon size={14} />
                ) : (
                  <InfoIcon size={14} />
                )}
              </span>
              <p className="font-label text-xs font-semibold truncate">{toast.message}</p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="shrink-0 rounded-full p-1 text-[#777587] hover:bg-indigo-500/10 hover:text-[#1E1B4B] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white transition"
              aria-label="Dismiss notification"
            >
              <XIcon size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
