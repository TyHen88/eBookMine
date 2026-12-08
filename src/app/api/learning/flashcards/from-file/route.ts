import fs from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authHelpers";
import { getAccessToken } from "@/lib/session";
import { downloadFile, downloadPublicFile } from "@/lib/drive";
import { prisma } from "@/lib/db";
import { getLocalBookFilePath, saveLocalBookFile } from "@/lib/localStorage";
import {
  extractPagesFromBuffer,
  extractPagesFromPdfBuffer,
} from "@/lib/learning/wordExtractor";
import { fillLowDensityPagesWithOcr } from "@/lib/rag/ocrFallbackService";
import {
  generateWordFlashcardsFromPages,
  resolveBookByIdOrDriveId,
} from "@/lib/learning/learningService";

export const dynamic = "force-dynamic";

type PipelineStageId =
  | "collecting"
  | "extracting"
  | "splitting"
  | "enriching"
  | "saving";

interface PipelineEvent {
  type: "progress" | "complete" | "error";
  stage?: PipelineStageId;
  message?: string;
  progress?: number;
  completed?: number;
  total?: number;
  imagesFound?: number;
  words?: string[];
  extractedCount?: number;
  pagesProcessed?: number;
  flashcards?: unknown[];
  error?: string;
}

interface ParsedInput {
  isFileUpload: boolean;
  fileBytes?: Uint8Array;
  fileName?: string;
  fileType?: string;
  bookId: string;
  maxWords: number;
  minLength: number;
  includeImages: boolean;
}

async function parseRequest(req: NextRequest): Promise<ParsedInput> {
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) throw new Error("Please select a PDF, TXT, or MD file.");
    return {
      isFileUpload: true,
      fileBytes: new Uint8Array(await file.arrayBuffer()),
      fileName: file.name,
      fileType: file.type,
      bookId: String(form.get("bookId") || "").trim(),
      maxWords: Math.min(50, Math.max(5, Number(form.get("maxWords")) || 20)),
      minLength: Math.min(10, Math.max(3, Number(form.get("minLength")) || 5)),
      includeImages: String(form.get("includeImages") ?? "true") !== "false",
    };
  }

  const body = await req.json();
  const bookId = String(body.bookId || "").trim();
  if (!bookId) throw new Error("Missing bookId");
  return {
    isFileUpload: false,
    bookId,
    maxWords: Math.min(50, Math.max(5, Number(body.maxWords) || 20)),
    minLength: Math.min(10, Math.max(3, Number(body.minLength)) || 5),
    includeImages: body.includeImages !== false,
  };
}

async function runPipeline(
  userId: string,
  input: ParsedInput,
  emit: (event: PipelineEvent) => void
) {
  let bookId = input.bookId;
  let chapterLabel = "Vocabulary Words";
  let pages: Array<{ page: number; text: string }> = [];

  if (input.isFileUpload && input.fileBytes && input.fileName) {
    const sizeKb = Math.max(1, Math.round(input.fileBytes.byteLength / 1024));
    emit({
      type: "progress",
      stage: "collecting",
      progress: 12,
      message: `Collected "${input.fileName}" (${sizeKb} KB)`,
    });

    emit({
      type: "progress",
      stage: "extracting",
      progress: 26,
      message: `Extracting text pages from ${input.fileName}...`,
    });

    pages = await extractPagesFromBuffer(input.fileBytes, input.fileName, input.fileType);
    chapterLabel = `Words from ${input.fileName.slice(0, 60)}`;

    if (!bookId) {
      const firstBook = await prisma.book.findFirst({
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (firstBook) {
        bookId = firstBook.id;
      } else {
        const createdBook = await prisma.book.create({
          data: {
            title: input.fileName.replace(/\.[^.]+$/, "") || "Uploaded Study File",
            fileName: input.fileName,
            mimeType: input.fileType || "text/plain",
            visibility: "PRIVATE",
            published: false,
          },
        });
        bookId = createdBook.id;
      }
    }
  } else {
    emit({
      type: "progress",
      stage: "collecting",
      progress: 10,
      message: "Locating book in library & cloud storage...",
    });

    const book = await resolveBookByIdOrDriveId(bookId);
    if (!book) throw new Error("Book not found");

    let pdfBytes: Uint8Array | null = null;
    let diagnosticNote = "";

    const localPath =
      getLocalBookFilePath(book.driveFileId || book.id) ||
      getLocalBookFilePath(book.id);

    if (localPath) {
      const fileBytes = await fs.readFile(localPath);
      pdfBytes = new Uint8Array(fileBytes);
      emit({
        type: "progress",
        stage: "extracting",
        progress: 24,
        message: `Loaded local PDF for "${book.title}" — extracting text pages...`,
      });
      try {
        pages = await extractPagesFromPdfBuffer(pdfBytes);
      } catch (err) {
        console.error("[from-file] Local PDF extraction error:", err);
        diagnosticNote = err instanceof Error ? err.message : "Local PDF parse error";
      }
    }

    if (pages.length === 0 && !pdfBytes && book.driveFileId) {
      emit({
        type: "progress",
        stage: "collecting",
        progress: 18,
        message: `Downloading "${book.title}" from Google Drive...`,
      });
      try {
        const token = await getAccessToken();
        const driveRes = token
          ? await downloadFile(token, book.driveFileId)
          : await downloadPublicFile(book.driveFileId);

        if (driveRes.ok) {
          const arrayBuf = await driveRes.arrayBuffer();
          pdfBytes = new Uint8Array(arrayBuf);
          saveLocalBookFile(book.driveFileId, pdfBytes).catch(() => {});
          emit({
            type: "progress",
            stage: "extracting",
            progress: 28,
            message: `Downloaded ${(pdfBytes.byteLength / (1024 * 1024)).toFixed(1)} MB — extracting text pages...`,
          });
          try {
            pages = await extractPagesFromPdfBuffer(pdfBytes);
          } catch (err) {
            console.error("[from-file] Drive PDF extraction error:", err);
            diagnosticNote = err instanceof Error ? err.message : "Drive PDF parse error";
          }
        } else {
          diagnosticNote = `Google Drive returned HTTP ${driveRes.status}`;
        }
      } catch (err) {
        console.error("[from-file] Google Drive download error:", err);
        diagnosticNote = err instanceof Error ? err.message : "Drive download error";
      }
    }

    if (pages.length === 0 && pdfBytes && pdfBytes.byteLength > 0) {
      emit({
        type: "progress",
        stage: "extracting",
        progress: 34,
        message: "Scanned PDF detected — running OCR on first 5 pages...",
      });
      try {
        const seedPages = [1, 2, 3, 4, 5].map((p) => ({ page: p, text: "" }));
        const ocrPages = await fillLowDensityPagesWithOcr(pdfBytes, seedPages, {
          lang: "eng",
        });
        pages = ocrPages.filter((p) => p.text && p.text.trim().length > 20);
      } catch (err) {
        console.error("[from-file] OCR fallback error:", err);
      }
    }

    if (pages.length === 0) {
      const [docPages, chunks] = await Promise.all([
        prisma.documentPage.findMany({
          where: { bookId: book.id },
          orderBy: { pageNumber: "asc" },
          take: 60,
        }),
        prisma.contentChunk.findMany({
          where: { bookId: book.id },
          orderBy: [{ page: "asc" }, { chunkIndex: "asc" }],
          take: 80,
        }),
      ]);

      if (docPages.length > 0) {
        pages = docPages.map((p) => ({ page: p.pageNumber, text: p.text }));
      } else if (chunks.length > 0) {
        pages = chunks.map((c) => ({ page: c.page || 1, text: c.content }));
      } else {
        const [highlights, notes] = await Promise.all([
          prisma.highlight.findMany({
            where: { bookId: book.id, userId },
            take: 40,
          }),
          prisma.note.findMany({
            where: { bookId: book.id, userId },
            take: 40,
          }),
        ]);
        if (highlights.length > 0 || notes.length > 0) {
          pages = [
            ...highlights.map((h) => ({ page: h.page, text: h.selectedText })),
            ...notes.map((n) => ({ page: n.page, text: n.content })),
          ];
        }
      }
    }

    if (pages.length === 0) {
      throw new Error(
        diagnosticNote
          ? `Could not extract text from "${book.title}" (${diagnosticNote}). Try uploading the PDF/TXT file directly.`
          : `No readable text could be extracted from "${book.title}". Try uploading a text-based PDF or TXT file.`
      );
    }

    chapterLabel = `Words from ${book.title.slice(0, 60)}`;
  }

  const flashcards = await generateWordFlashcardsFromPages(userId, bookId, pages, {
    maxWords: input.maxWords,
    minLength: input.minLength,
    includeImages: input.includeImages,
    chapterLabel,
    onProgress: (ev) => {
      if (ev.stage === "splitting") {
        emit({
          type: "progress",
          stage: "splitting",
          progress: 45,
          message: ev.message,
          total: ev.total,
          words: ev.words,
        });
      } else if (ev.stage === "enriching") {
        const ratio = ev.total ? (ev.completed || 0) / ev.total : 1;
        emit({
          type: "progress",
          stage: "enriching",
          progress: Math.min(88, Math.round(48 + ratio * 40)),
          message: ev.message,
          completed: ev.completed,
          total: ev.total,
          imagesFound: ev.imagesFound,
        });
      } else if (ev.stage === "saving") {
        emit({
          type: "progress",
          stage: "saving",
          progress: 94,
          message: ev.message,
          total: ev.total,
          imagesFound: ev.imagesFound,
        });
      }
    },
  });

  const imagesFound = flashcards.filter((c) => Boolean(c.imageUrl)).length;

  return {
    flashcards,
    extractedCount: flashcards.length,
    pagesProcessed: pages.length,
    imagesFound,
  };
}

/**
 * POST /api/learning/flashcards/from-file
 * Pass `?stream=1` for live NDJSON pipeline progress streaming.
 */
export async function POST(req: NextRequest) {
  const { user, response } = await requireUser();
  if (response) return response;

  const wantsStream = req.nextUrl.searchParams.get("stream") === "1";

  let parsedInput: ParsedInput;
  try {
    parsedInput = await parseRequest(req);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Invalid request";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  if (!wantsStream) {
    try {
      const result = await runPipeline(user.id, parsedInput, () => {});
      return NextResponse.json(result);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to split file into word flashcards";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: PipelineEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        } catch {
          // stream closed by client
        }
      };

      try {
        const result = await runPipeline(user.id, parsedInput, send);
        send({
          type: "complete",
          progress: 100,
          message: `Created ${result.extractedCount} word flashcards!`,
          extractedCount: result.extractedCount,
          pagesProcessed: result.pagesProcessed,
          imagesFound: result.imagesFound,
          flashcards: result.flashcards,
        });
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Pipeline failed while converting document";
        send({ type: "error", error: msg });
      } finally {
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
