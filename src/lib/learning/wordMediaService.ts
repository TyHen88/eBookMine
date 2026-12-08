/**
 * Free, zero-API-key Word Media, Dictionary & Datamuse Lexical Enrichment Service.
 *
 * Lexical Relations (100% free, 100k req/day, no API key required):
 *   - Datamuse API (https://api.datamuse.com/words): synonyms, antonyms, hypernyms, homophones
 *   - Free Dictionary API (https://api.dictionaryapi.dev/api/v2/entries/en/<word>):
 *     definitions, IPA phonetics, audio pronunciation, part of speech, example sentences
 *
 * High-Quality Photography Fallback Chain (100% free, no API key required):
 *   1. Openverse API (strictly filtered to wide photographs, excluding logos/diagrams/scans)
 *   2. Openverse fallback with concrete Datamuse hypernym/synonym for abstract terms
 *   3. Wikipedia REST Page Summary API (only high-res non-diagram photos)
 *   4. Wikimedia Commons Search API (bitmap photographs only)
 */

export interface FreeWordImageResult {
  imageUrl: string;
  source: "openverse" | "wikipedia" | "wikimedia";
  attribution?: string;
}

export interface FreeWordDefinitionResult {
  word: string;
  definition: string;
  phonetic?: string;
  audioUrl?: string;
  partOfSpeech?: string;
  example?: string;
}

export interface DatamuseRelations {
  synonyms: string[];
  antonyms: string[];
  hypernyms: string[];
  homophones: string[];
}

export interface EnrichedWordCard {
  word: string;
  question: string;
  answer: string;
  imageUrl?: string;
  imageSource?: string;
  phonetic?: string;
  audioUrl?: string;
  partOfSpeech?: string;
  example?: string;
  synonyms?: string;
  antonyms?: string;
  page?: number;
  difficulty: "easy" | "medium" | "hard";
}

const USER_AGENT = "eBookMine-Flashcards/1.1 (https://github.com/TyHen88/eBookMine)";

const BAD_IMAGE_PATTERNS =
  /(logo|icon|flag|map|diagram|chart|graph|scan|coat_of_arms|signature|symbol|ambox|commons-logo|question_book|stub|wikimedia|wiki-letter|disambig|blank|placeholder|portrait_of|seal_of|emblem|crest|stamp|currency|coin|text_of|page_|book_cover)/i;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isCleanPhotoUrl(url?: string | null, title?: string | null): url is string {
  if (!url || typeof url !== "string") return false;
  if (!/^https?:\/\//i.test(url)) return false;
  if (/\.(svg|tif|tiff|pdf|ogv|webm|mp4|gif|ico)(\?|$)/i.test(url)) return false;
  if (BAD_IMAGE_PATTERNS.test(url)) return false;
  if (title && BAD_IMAGE_PATTERNS.test(title)) return false;
  return true;
}

/**
 * Fetch synonyms, antonyms, hypernyms (broader concepts), and homophones
 * via the free Datamuse API (100,000 req/day, no API key required).
 */
export async function fetchDatamuseRelations(word: string): Promise<DatamuseRelations> {
  const cleaned = word.trim().toLowerCase().replace(/[^a-z-]/g, "");
  if (!cleaned) {
    return { synonyms: [], antonyms: [], hypernyms: [], homophones: [] };
  }

  const base = "https://api.datamuse.com/words";
  const [synData, antData, hypData, homData] = await Promise.all([
    fetchJsonWithTimeout<Array<{ word: string }>>(`${base}?rel_syn=${encodeURIComponent(cleaned)}&max=6`, 3500),
    fetchJsonWithTimeout<Array<{ word: string }>>(`${base}?rel_ant=${encodeURIComponent(cleaned)}&max=5`, 3500),
    fetchJsonWithTimeout<Array<{ word: string }>>(`${base}?rel_spc=${encodeURIComponent(cleaned)}&max=4`, 3500),
    fetchJsonWithTimeout<Array<{ word: string }>>(`${base}?rel_hom=${encodeURIComponent(cleaned)}&max=3`, 3500),
  ]);

  const cleanList = (arr: Array<{ word: string }> | null) =>
    (arr || [])
      .map((x) => x.word?.trim())
      .filter((w): w is string => Boolean(w) && w.toLowerCase() !== cleaned && /^[a-z -]+$/i.test(w));

  return {
    synonyms: cleanList(synData).slice(0, 5),
    antonyms: cleanList(antData).slice(0, 4),
    hypernyms: cleanList(hypData).slice(0, 3),
    homophones: cleanList(homData).slice(0, 3),
  };
}

/**
 * 1. Openverse API — strictly filtered for real wide photographs (no diagrams/scans/clipart).
 */
async function tryOpenversePhoto(query: string): Promise<FreeWordImageResult | null> {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
    `&category=photograph&aspect_ratio=wide&page_size=10&mature=false`;

  const data = await fetchJsonWithTimeout<{
    results?: Array<{
      thumbnail?: string;
      url?: string;
      title?: string;
      width?: number;
      height?: number;
      creator?: string;
      license?: string;
    }>;
  }>(url, 4500);

  if (!data?.results?.length) return null;

  for (const item of data.results) {
    if (item.width && item.width < 320) continue;
    if (item.width && item.height && item.width / item.height > 3.2) continue;
    const candidate = item.thumbnail || item.url;
    if (isCleanPhotoUrl(candidate, item.title)) {
      return {
        imageUrl: candidate,
        source: "openverse",
        attribution: item.creator ? `${item.creator} (${item.license || "CC"})` : "Openverse",
      };
    }
  }
  return null;
}

/**
 * 2. Wikipedia REST Page Summary API — only accepts clean non-diagram high-res thumbnails.
 */
async function tryWikipediaPhoto(query: string): Promise<FreeWordImageResult | null> {
  const slug = encodeURIComponent(query.trim().replace(/\s+/g, "_"));
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`;

  const data = await fetchJsonWithTimeout<{
    type?: string;
    thumbnail?: { source?: string; width?: number; height?: number };
    originalimage?: { source?: string; width?: number; height?: number };
    title?: string;
  }>(url, 4000);

  if (!data || data.type === "disambiguation") return null;
  const thumb = data.thumbnail;
  if (thumb?.width && thumb.width < 260) return null;
  if (thumb?.width && thumb?.height && thumb.height / thumb.width > 1.8) return null;

  const candidate = thumb?.source || data.originalimage?.source;
  if (isCleanPhotoUrl(candidate, data.title)) {
    return {
      imageUrl: candidate,
      source: "wikipedia",
      attribution: data.title ? `Wikipedia: ${data.title}` : "Wikipedia",
    };
  }
  return null;
}

/**
 * 3. Wikimedia Commons Search API — bitmap photography fallback only.
 */
async function tryWikimediaPhoto(query: string): Promise<FreeWordImageResult | null> {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
    `&gsrnamespace=6&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&gsrlimit=6` +
    `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=640&format=json&origin=*`;

  const data = await fetchJsonWithTimeout<{
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            mime?: string;
            width?: number;
            height?: number;
          }>;
        }
      >;
    };
  }>(url, 4500);

  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    if (info.mime && !/^image\/(jpeg|webp)$/i.test(info.mime)) continue;
    if (info.width && info.width < 320) continue;
    if (info.width && info.height && info.height / info.width > 1.7) continue;
    const candidate = info.thumburl || info.url;
    if (isCleanPhotoUrl(candidate, page.title)) {
      return {
        imageUrl: candidate,
        source: "wikimedia",
        attribution: "Wikimedia Commons",
      };
    }
  }
  return null;
}

/**
 * Fetch a clean, high-quality photograph for a vocabulary word using keyless public APIs.
 * Prioritizes real Openverse photography and falls back to concrete Datamuse concepts.
 */
export async function fetchFreeWordImage(
  word: string,
  fallbackTerms: string[] = []
): Promise<FreeWordImageResult | null> {
  const cleaned = word.trim();
  if (!cleaned) return null;

  // 1. Real wide photography from Openverse
  const openverseDirect = await tryOpenversePhoto(cleaned);
  if (openverseDirect) return openverseDirect;

  // 2. Clean Wikipedia thumbnail (for concrete nouns/concepts)
  const wikiDirect = await tryWikipediaPhoto(cleaned);
  if (wikiDirect) return wikiDirect;

  // 3. If the word is abstract, try Openverse with its concrete Datamuse hypernym/synonym
  for (const term of fallbackTerms.slice(0, 2)) {
    const openverseConcept = await tryOpenversePhoto(term);
    if (openverseConcept) return openverseConcept;
  }

  // 4. Wikimedia Commons bitmap photography fallback
  return tryWikimediaPhoto(cleaned);
}

/**
 * Fetch free English definition, phonetic IPA, audio pronunciation, and example sentence.
 */
export async function fetchFreeWordDefinition(
  word: string
): Promise<FreeWordDefinitionResult | null> {
  const cleaned = word.trim().toLowerCase().replace(/[^a-z-]/g, "");
  if (!cleaned) return null;

  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
    cleaned
  )}`;

  const data = await fetchJsonWithTimeout<
    Array<{
      word?: string;
      phonetic?: string;
      phonetics?: Array<{ text?: string; audio?: string }>;
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string; example?: string }>;
      }>;
    }>
  >(url, 4000);

  if (!Array.isArray(data) || data.length === 0) return null;
  const entry = data[0];
  const phonetic =
    entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || undefined;
  const audioUrl =
    entry.phonetics?.find((p) => p.audio && p.audio.trim().length > 0)?.audio ||
    undefined;

  const firstMeaning = entry.meanings?.[0];
  const firstDef = firstMeaning?.definitions?.[0];

  if (!firstDef?.definition) return null;

  return {
    word: entry.word || cleaned,
    definition: firstDef.definition,
    phonetic,
    audioUrl: audioUrl?.startsWith("//") ? `https:${audioUrl}` : audioUrl,
    partOfSpeech: firstMeaning?.partOfSpeech,
    example: firstDef.example,
  };
}

/**
 * Enrich a single extracted word with Free Dictionary meaning, Datamuse synonyms/antonyms,
 * and a quality-filtered free photograph.
 */
export async function enrichWordForFlashcard(
  word: string,
  options?: {
    contextSentence?: string;
    page?: number;
    includeImages?: boolean;
  }
): Promise<EnrichedWordCard> {
  const includeImages = options?.includeImages !== false;

  const [dict, relations] = await Promise.all([
    fetchFreeWordDefinition(word),
    fetchDatamuseRelations(word),
  ]);

  const fallbackTerms = [...relations.hypernyms, ...relations.synonyms];
  const img = includeImages
    ? await fetchFreeWordImage(word, fallbackTerms)
    : null;

  const capitalized = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  const difficulty: "easy" | "medium" | "hard" =
    word.length >= 10 ? "hard" : word.length >= 7 ? "medium" : "easy";

  const answer = dict?.definition
    ? dict.definition
    : options?.contextSentence
    ? `Used in context: "${options.contextSentence}"`
    : `Vocabulary term extracted from your reading material: "${capitalized}".`;

  return {
    word: capitalized,
    question: capitalized,
    answer,
    imageUrl: img?.imageUrl,
    imageSource: img?.source,
    phonetic: dict?.phonetic,
    audioUrl: dict?.audioUrl,
    partOfSpeech: dict?.partOfSpeech,
    example: options?.contextSentence || dict?.example,
    synonyms: relations.synonyms.length > 0 ? relations.synonyms.join(", ") : undefined,
    antonyms: relations.antonyms.length > 0 ? relations.antonyms.join(", ") : undefined,
    page: options?.page,
    difficulty,
  };
}
