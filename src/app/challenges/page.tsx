import Header from "@/components/Header";
import ReadingChallenges from "@/components/ReadingChallenges";

export const dynamic = "force-dynamic";

export default function ChallengesPage() {
  return (
    <div className="min-h-screen flex flex-col font-sans text-[#1E1B4B] dark:text-[#f3eeff]">
      <Header />
      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-5 px-5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-14 md:pl-24 animate-fade-in">
        <ReadingChallenges />
      </main>
    </div>
  );
}
