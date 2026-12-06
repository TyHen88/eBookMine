import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import ScrollToTop from "@/components/ScrollToTop";
import VerticalNav from "@/components/VerticalNav";
import FloatingAiBot from "@/components/FloatingAiBot";

export const metadata: Metadata = {
  title: "eBookMine — Read, Understand & Remember Books with AI",
  description:
    "Your personal eBook library powered by AI. Read, analyze, search multi-page vector embeddings, and master topics with smart flashcards.",
  openGraph: {
    title: "eBookMine — Read, Understand & Remember Books with AI",
    description:
      "Your personal eBook library powered by AI. Read, analyze, search multi-page vector embeddings, and master topics with smart flashcards.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "eBookMine — Read, Understand & Remember Books with AI",
    description:
      "Your personal eBook library powered by AI. Read, analyze, search multi-page vector embeddings, and master topics with smart flashcards.",
  },
  appleWebApp: {
    capable: true,
    title: "eBookMine",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  // Lock the browser's own zoom: no pinch-to-zoom of the whole page, and no
  // iOS auto-zoom when a search/text input is focused. The reader has its own
  // in-app zoom (the +/- controls), which is what should scale the page.
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&family=Noto+Sans+Khmer:wght@100..900&family=Kantumruy+Pro:ital,wght@0,100..900;1,100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="font-sans antialiased">
        {/* Fixed Liquid Glass ambient gradient washes so frosted panels have depth to refract */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="absolute -top-40 -right-24 h-[34rem] w-[34rem] rounded-full bg-indigo-400/20 blur-[110px] dark:bg-indigo-600/22" />
          <div className="absolute top-[22%] -left-32 h-[30rem] w-[30rem] rounded-full bg-violet-400/20 blur-[110px] dark:bg-violet-600/20" />
          <div className="absolute -bottom-40 left-1/3 h-[32rem] w-[32rem] rounded-full bg-amber-300/12 blur-[120px] dark:bg-brand-700/18" />
        </div>
        <Providers>
          <VerticalNav />
          {children}
          <FloatingAiBot />
        </Providers>
        <ScrollToTop />
      </body>
    </html>
  );
}
