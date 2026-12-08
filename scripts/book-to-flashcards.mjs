#!/usr/bin/env node
/**
 * eBookMine Book/File -> Vocabulary Flashcards Service (.mjs)
 *
 * Splits any local PDF, TXT, MD, or CSV book/file into ranked vocabulary words,
 * enriches each word with free keyless APIs:
 *   - Images: Openverse API -> Wikipedia REST Summary API -> Wikimedia Commons API
 *   - Meaning & Pronunciation: Free Dictionary API (dictionaryapi.dev)
 *
 * Usage:
 *   node scripts/book-to-flashcards.mjs path/to/book.pdf --max=25 --min-len=5 --out=flashcards.json
 *   node scripts/book-to-flashcards.mjs notes.txt --no-images
 */

import fs from "fs/promises";
import path from "path";

const USER_AGENT = "eBookMine-Flashcards/1.0 (https://github.com/TyHen88/eBookMine)";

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

function parseArgs(argv) {
  const args = {
    input: null,
    maxWords: 25,
    minLength: 5,
    includeImages: true,
    includeDictionary: true,
    out: null,
  };

  for (const token of argv) {
    if (token === "--no-images") args.includeImages = false;
    else if (token === "--no-dict") args.includeDictionary = false;
    else if (token.startsWith("--max=")) args.maxWords = Math.max(1, parseInt(token.slice(6), 10) || 25);
    else if (token.startsWith("--min-len=")) args.minLength = Math.max(3, parseInt(token.slice(10), 10) || 5);
    else if (token.startsWith("--out=")) args.out = token.slice(6);
    else if (!token.startsWith("--") && !args.input) args.input = token;
  }
  return args;
}

async function fetchJson(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isUsableImage(url) {
  return (
    typeof url === "string" &&
    /^https?:\/\//i.test(url) &&
    !/\.(svg|tif|tiff|pdf|ogv|webm|mp4)(\?|$)/i.test(url)
  );
}

export async function fetchFreeWordImage(word) {
  // 1. Wikipedia REST Page Summary (free, no key)
  const slug = encodeURIComponent(word.trim().replace(/\s+/g, "_"));
  const wiki = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, 4000);
  if (wiki && wiki.type !== "disambiguation") {
    const img = wiki.thumbnail?.source || wiki.originalimage?.source;
    if (isUsableImage(img)) return { imageUrl: img, source: "wikipedia" };
  }

  // 2. Openverse CC Image Search (free, anonymous, no key)
  const ov = await fetchJson(
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(word)}&page_size=5&mature=false`,
    4500
  );
  for (const item of ov?.results || []) {
    const img = item.thumbnail || item.url;
    if (isUsableImage(img)) return { imageUrl: img, source: "openverse" };
  }

  // 3. Wikimedia Commons Search API (free, no key)
  const wm = await fetchJson(
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      word
    )}&gsrlimit=4&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&format=json&origin=*`,
    4500
  );
  const pages = wm?.query?.pages ? Object.values(wm.query.pages) : [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    if (info.mime && !/^image\/(jpeg|png|webp)/i.test(info.mime)) continue;
    const img = info.thumburl || info.url;
    if (isUsableImage(img)) return { imageUrl: img, source: "wikimedia" };
  }

  return null;
}

export async function fetchFreeWordDefinition(word) {
  const cleaned = word.trim().toLowerCase().replace(/[^a-z-]/g, "");
  if (!cleaned) return null;
  const data = await fetchJson(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned)}`,
    4000
  );
  if (!Array.isArray(data) || !data[0]) return null;
  const entry = data[0];
  const phonetic = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || null;
  const rawAudio = entry.phonetics?.find((p) => p.audio && p.audio.trim())?.audio || null;
  const meaning = entry.meanings?.[0];
  const def = meaning?.definitions?.[0];
  if (!def?.definition) return null;

  return {
    definition: def.definition,
    phonetic,
    audioUrl: rawAudio?.startsWith("//") ? `https:${rawAudio}` : rawAudio,
    partOfSpeech: meaning?.partOfSpeech || null,
    example: def.example || null,
  };
}

export async function extractPagesFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const bytes = await fs.readFile(filePath);

  if (ext === ".pdf") {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(bytes),
      useSystemFonts: true,
      isEvalSupported: false,
    }).promise;

    const pages = [];
    const total = Math.min(doc.numPages, 60);
    for (let p = 1; p <= total; p++) {
      const pageObj = await doc.getPage(p);
      const content = await pageObj.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? String(item.str) : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) pages.push({ page: p, text });
    }
    return pages;
  }

  const text = bytes.toString("utf-8").replace(/\r\n/g, "\n").trim();
  const pages = [];
  for (let i = 0; i < text.length; i += 1800) {
    pages.push({ page: pages.length + 1, text: text.slice(i, i + 1800) });
  }
  return pages;
}

export function splitPagesToVocabularyWords(pages, { maxWords = 25, minLength = 5 } = {}) {
  const wordMap = new Map();

  for (const { page, text } of pages) {
    const sentences = text
      .replace(/\s+/g, " ")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12 && s.length <= 280);

    const sentenceByWord = new Map();
    for (const s of sentences) {
      for (const raw of s.match(/\b[a-zA-Z]{3,22}\b/g) || []) {
        const lower = raw.toLowerCase();
        if (!sentenceByWord.has(lower)) sentenceByWord.set(lower, s);
      }
    }

    for (const raw of text.match(/\b[a-zA-Z]{3,22}\b/g) || []) {
      const lower = raw.toLowerCase();
      if (lower.length < minLength || lower.length > 20) continue;
      if (STOP_WORDS.has(lower) || /(.)\1{2,}/.test(lower)) continue;

      const prev = wordMap.get(lower);
      if (prev) {
        prev.count += 1;
      } else {
        wordMap.set(lower, {
          word: lower,
          count: 1,
          page,
          contextSentence: sentenceByWord.get(lower) || null,
        });
      }
    }
  }

  return Array.from(wordMap.values())
    .map((item) => ({
      ...item,
      score:
        Math.min(10, item.word.length - minLength + 2) * 1.4 +
        Math.min(8, Math.log2(item.count + 1) * 2.5) +
        (item.contextSentence ? 2 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxWords);
}

export async function convertFileToFlashcards(filePath, options = {}) {
  const pages = await extractPagesFromFile(filePath);
  const words = splitPagesToVocabularyWords(pages, options);
  const cards = [];

  // Process in small concurrent batches of 4 to stay polite with free APIs
  const batchSize = 4;
  for (let i = 0; i < words.length; i += batchSize) {
    const slice = words.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      slice.map(async (item) => {
        const [dict, img] = await Promise.all([
          options.includeDictionary !== false ? fetchFreeWordDefinition(item.word) : null,
          options.includeImages !== false ? fetchFreeWordImage(item.word) : null,
        ]);

        const titleWord = item.word.charAt(0).toUpperCase() + item.word.slice(1);
        return {
          question: titleWord,
          answer:
            dict?.definition ||
            (item.contextSentence
              ? `Context: "${item.contextSentence}"`
              : `Vocabulary term from ${path.basename(filePath)}`),
          imageUrl: img?.imageUrl || null,
          imageSource: img?.source || null,
          phonetic: dict?.phonetic || null,
          audioUrl: dict?.audioUrl || null,
          partOfSpeech: dict?.partOfSpeech || null,
          example: item.contextSentence || dict?.example || null,
          page: item.page,
          difficulty: item.word.length >= 10 ? "hard" : item.word.length >= 7 ? "medium" : "easy",
        };
      })
    );
    cards.push(...batchResults);
  }

  return {
    sourceFile: path.basename(filePath),
    pagesProcessed: pages.length,
    totalCards: cards.length,
    flashcards: cards,
  };
}

// Direct CLI entrypoint
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectRun) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input) {
    console.log(
      "Usage: node scripts/book-to-flashcards.mjs <file.pdf|file.txt|file.md> [--max=25] [--min-len=5] [--no-images] [--no-dict] [--out=cards.json]"
    );
    process.exit(1);
  }

  const resolvedInput = path.resolve(args.input);
  const result = await convertFileToFlashcards(resolvedInput, args);

  if (args.out) {
    const outPath = path.resolve(args.out);
    await fs.writeFile(outPath, JSON.stringify(result, null, 2), "utf-8");
    console.log(
      `[book-to-flashcards] Extracted ${result.totalCards} word flashcards from "${result.sourceFile}" (${result.pagesProcessed} pages) -> ${outPath}`
    );
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
}
