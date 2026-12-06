"use client";

import React, { useState } from "react";
import Header from "@/components/Header";
import GoogleTranslateModal from "@/components/GoogleTranslateModal";
import { SparklesIcon, TranslateIcon, VolumeIcon } from "@/components/ui/icons";

export default function TranslatePage() {
  const [sourceText] = useState("");
  const [targetLang] = useState("km");

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <Header />

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
        {/* Translate Workspace Hero Banner */}
        <section className="glass-hero relative overflow-hidden rounded-[2rem] p-5 sm:p-7 text-white">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-[#c3c0ff]/20 blur-3xl" />

          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/16 px-3 py-1 font-label text-xs font-semibold text-white backdrop-blur-md">
                  <TranslateIcon size={12} className="text-[#c3c0ff]" />
                  <span>Neural Language Studio</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/20 px-2.5 py-1 font-label text-xs font-semibold text-emerald-100 backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  Khmer & 18+ Languages
                </span>
              </div>

              <h1 className="font-extrabold tracking-[-0.02em] text-white text-[26px] leading-[32px] sm:text-[34px] sm:leading-[42px]">
                eBookMine AI Translate
              </h1>
              <p className="max-w-2xl text-sm text-[#e2dfff]">
                Translate passages between English, Khmer (ភាសាខ្មែរ), and 18+ languages with native text-to-speech and bilingual AI grammar explanations.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-2 shrink-0">
              <div className="glass-hero-inner inline-flex items-center gap-2 rounded-full px-4 py-2 font-label text-xs font-semibold text-white">
                <VolumeIcon size={14} className="text-[#c3c0ff]" />
                <span>Native Audio Pronunciation</span>
              </div>
              <div className="glass-hero-inner inline-flex items-center gap-2 rounded-full px-4 py-2 font-label text-xs font-semibold text-white">
                <SparklesIcon size={14} className="text-[#F59E0B]" />
                <span>AI Contextual Breakdown</span>
              </div>
            </div>
          </div>
        </section>

        {/* Embedded Translate Studio */}
        <div className="w-full">
          <GoogleTranslateModal
            initialText={sourceText}
            initialTargetLang={targetLang}
            isEmbed={true}
          />
        </div>
      </main>
    </div>
  );
}
