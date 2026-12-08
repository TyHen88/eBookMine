import path from "path";
import { pathToFileURL } from "url";

/**
 * Book & File Word Extractor.
 * Splits PDF or plain-text (.txt, .md, .csv) documents into clean, deduplicated
 * vocabulary words with their source page number and context sentence.
 */

export interface ExtractedWordItem {
  word: string;
  count: number;
  page?: number;
  contextSentence?: string;
}

export interface WordExtractOptions {
  maxWords?: number;
  minLength?: number;
}

const STOP_WORDS = new Set([
  "about", "above", "after", "again", "against", "almost", "alone", "along",
  "already", "also", "although", "always", "among", "another", "around",
  "because", "become", "before", "began", "begin", "behind", "being", "below",
  "between", "beyond", "both", "bring", "built", "called", "cannot", "chapter",
  "could", "course", "doing", "during", "early", "either", "enough", "every",
  "example", "first", "found", "further", "given", "going", "great", "group",
  "having", "hence", "herself", "himself", "however", "inside", "instead",
  "itself", "known", "large", "later", "least", "level", "likely", "little",
  "local", "making", "maybe", "might", "months", "mostly", "myself", "never",
  "number", "often", "order", "other", "others", "outside", "pages", "parts",
  "people", "place", "point", "possible", "present", "rather", "really",
  "right", "second", "section", "seems", "several", "shall", "should", "shown",
  "since", "small", "something", "sometimes", "still", "study", "system",
  "taken", "taking", "thank", "their", "theirs", "there", "these", "thing",
  "things", "think", "third", "those", "though", "three", "through", "times",
  "today", "together", "toward", "under", "until", "using", "usually", "value",
  "various", "water", "where", "whether", "which", "while", "whose", "within",
  "without", "woman", "words", "world", "would", "write", "written", "years",
  "young", "yours", "yourself", "page", "book", "figure", "table", "index",
  "copyright", "edition", "press", "university", "published", "rights",
  "reserved", "introduction", "contents", "preface", "appendix", "notes",
]);

function splitIntoSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 280);
}

/**
 * Extract ranked vocabulary words from an array of page-segmented text blocks.
 */
export function extractVocabularyWordsFromPages(
  pages: Array<{ page: number; text: string }>,
  options?: WordExtractOptions
): ExtractedWordItem[] {
  const maxWords = Math.min(100, Math.max(1, options?.maxWords ?? 25));
  const minLength = Math.min(12, Math.max(3, options?.minLength ?? 5));

  const wordMap = new Map<
    string,
    { count: number; page: number; contextSentence?: string }
  >();

  for (const { page, text } of pages) {
    if (!text) continue;
    const sentences = splitIntoSentences(text);
    const sentenceIndex = new Map<string, string>();

    for (const sentence of sentences) {
      const tokens = sentence.match(/\b[a-zA-Z]{3,22}\b/g) || [];
      for (const raw of tokens) {
        const lower = raw.toLowerCase();
        if (!sentenceIndex.has(lower)) {
          sentenceIndex.set(lower, sentence);
        }
      }
    }

    const allTokens = text.match(/\b[a-zA-Z]{3,22}\b/g) || [];
    for (const raw of allTokens) {
      const lower = raw.toLowerCase();
      if (lower.length < minLength || lower.length > 20) continue;
      if (STOP_WORDS.has(lower)) continue;
      if (/^(http|www|isbn|pdf|html|json)/.test(lower)) continue;
      if (/(.)\1{2,}/.test(lower)) continue; // skip repeated-letter artifacts

      const existing = wordMap.get(lower);
      if (existing) {
        existing.count += 1;
        if (!existing.contextSentence && sentenceIndex.has(lower)) {
          existing.contextSentence = sentenceIndex.get(lower);
        }
      } else {
        wordMap.set(lower, {
          count: 1,
          page,
          contextSentence: sentenceIndex.get(lower),
        });
      }
    }
  }

  // Score vocabulary words: prefer words with meaningful length & moderate frequency
  const scored = Array.from(wordMap.entries()).map(([word, meta]) => {
    const lengthBonus = Math.min(10, word.length - minLength + 2) * 1.4;
    const freqScore = Math.min(8, Math.log2(meta.count + 1) * 2.5);
    const contextBonus = meta.contextSentence ? 2 : 0;
    return {
      word,
      count: meta.count,
      page: meta.page,
      contextSentence: meta.contextSentence,
      score: lengthBonus + freqScore + contextBonus,
    };
  });

  scored.sort((a, b) => b.score - a.score || b.count - a.count);

  return scored.slice(0, maxWords).map(({ word, count, page, contextSentence }) => ({
    word,
    count,
    page,
    contextSentence,
  }));
}

/**
 * Extract page-segmented text from a PDF buffer using pdfjs-dist legacy build.
 */
export async function extractPagesFromPdfBuffer(
  bytes: Uint8Array,
  maxPages = 60
): Promise<Array<{ page: number; text: string }>> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

  // Explicitly point workerSrc to the real Node.js worker file so Next.js
  // server chunks never fail with "Setting up fake worker failed".
  try {
    const workerPath = path.join(
      process.cwd(),
      "node_modules",
      "pdfjs-dist",
      "legacy",
      "build",
      "pdf.worker.mjs"
    );
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
  } catch {
    // ignore if already configured
  }

  const loadingTask = pdfjs.getDocument({
    data: bytes,
    useSystemFonts: true,
    disableFontFace: true,
    isEvalSupported: false,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = Math.min(pdfDoc.numPages, maxPages);
  const pages: Array<{ page: number; text: string }> = [];

  for (let p = 1; p <= totalPages; p++) {
    const pageObj = await pdfDoc.getPage(p);
    const content = await pageObj.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? String(item.str) : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) {
      pages.push({ page: p, text });
    }
  }

  return pages;
}

/**
 * Extract page-segmented text from an uploaded file (PDF, TXT, MD, CSV).
 */
export async function extractPagesFromBuffer(
  bytes: Uint8Array,
  fileName: string,
  mimeType?: string
): Promise<Array<{ page: number; text: string }>> {
  const lowerName = fileName.toLowerCase();
  const isPdf =
    mimeType === "application/pdf" || lowerName.endsWith(".pdf");

  if (isPdf) {
    return extractPagesFromPdfBuffer(bytes);
  }

  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const cleaned = rawText.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  // Split plain text into ~1800-char virtual pages for readable provenance
  const pages: Array<{ page: number; text: string }> = [];
  const chunkSize = 1800;
  for (let i = 0; i < cleaned.length; i += chunkSize) {
    pages.push({
      page: pages.length + 1,
      text: cleaned.slice(i, i + chunkSize),
    });
  }
  return pages;
}
