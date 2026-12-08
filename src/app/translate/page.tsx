"use client";

import React, { useState } from "react";
import Header from "@/components/Header";
import GoogleTranslateModal from "@/components/GoogleTranslateModal";
import { MenuHeroCard } from "@/components/ui";
import { SparklesIcon, TranslateIcon, VolumeIcon } from "@/components/ui/icons";

export default function TranslatePage() {
  const [sourceText] = useState("");
  const [targetLang] = useState("km");

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <Header />

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
        {/* Compact Translate Workspace Menu Banner */}
        <MenuHeroCard
          theme="sky"
          icon={<TranslateIcon size={19} />}
          title="AI Translate Studio"
          eyebrow="Khmer & 18+ Languages"
          description="Translate passages between English, Khmer (ភាសាខ្មែរ), and 18+ languages with audio & AI breakdowns."
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <span className="glass-menu-inner inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[11px] font-semibold text-[#1E1B4B] dark:text-slate-200">
                <VolumeIcon size={13} className="text-sky-600 dark:text-sky-300" />
                <span>Native Audio</span>
              </span>
              <span className="glass-menu-inner inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-[11px] font-semibold text-[#1E1B4B] dark:text-slate-200">
                <SparklesIcon size={13} className="text-[#F59E0B]" />
                <span>AI Grammar</span>
              </span>
            </div>
          }
        />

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
