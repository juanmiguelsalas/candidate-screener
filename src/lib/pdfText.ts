import * as pdfjsLib from 'pdfjs-dist';
import { auditPdfPageItems, auditPlainText, type PdfTextItemLike } from './pdfSecurity';
import type { SecurityFlag } from './supabase';

// Worker is served from /public to avoid a runtime CDN dependency.
// Keep it in sync with the installed pdfjs-dist version via the postinstall script.
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';


const MAX_PAGINAS = 20;
const MAX_OCR_PAGES = 5;
const OCR_RENDER_SCALE = 1.75;

export interface PdfExtractionResult {
  text: string;
  securityFlags: SecurityFlag[];
  ocrUsed: boolean;
}

/** Render pages to canvas and extract text with Tesseract.js when no text layer exists. */
async function runClientOcr(
  pdf: pdfjsLib.PDFDocumentProxy,
  maxPages = MAX_OCR_PAGES,
  onProgress?: (page: number, total: number) => void
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng+spa+ita');
  const total = Math.min(pdf.numPages, maxPages);
  const ocrTexts: string[] = [];

  try {
    for (let i = 1; i <= total; i++) {
      onProgress?.(i, total);
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: OCR_RENDER_SCALE });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        continue;
      }
      await page.render({ canvasContext: ctx, viewport }).promise;
      const { data } = await worker.recognize(canvas);
      if (data.text?.trim()) {
        ocrTexts.push(data.text.trim());
      }
    }
  } finally {
    await worker.terminate();
  }

  return ocrTexts.join('\n\n');
}

/**
 * Extract PDF text with security auditing (tiny font, off-page, prompt injection)
 * and automatic client-side OCR fallback for image-only scanned PDFs.
 */
export async function extractPdfWithAudit(
  fileOrBuffer: File | ArrayBuffer,
  opts?: {
    maxPages?: number;
    enableOcr?: boolean;
    onOcrProgress?: (page: number, total: number) => void;
  }
): Promise<PdfExtractionResult> {
  const maxPaginas = opts?.maxPages ?? MAX_PAGINAS;
  const enableOcr = opts?.enableOcr ?? true;

  const arrayBuffer =
    fileOrBuffer instanceof ArrayBuffer
      ? fileOrBuffer
      : await fileOrBuffer.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = Math.min(pdf.numPages, maxPaginas);
  const texts: string[] = [];
  const allFlags: SecurityFlag[] = [];

  for (let i = 1; i <= totalPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: PdfTextItemLike[] = content.items
      .filter((item): item is { str: string; transform: number[] } & typeof item => 'str' in item)
      .map((item) => ({ str: item.str, transform: item.transform }));
    const audited = auditPdfPageItems(
      items,
      { width: viewport.width, height: viewport.height },
      i
    );
    texts.push(audited.cleanText);
    allFlags.push(...audited.flags);
  }

  const fullText = texts.join('\n\n');
  if (fullText.trim().length > 0) {
    return {
      text: fullText,
      securityFlags: allFlags,
      ocrUsed: false,
    };
  }

  if (!enableOcr || typeof document === 'undefined') {
    throw new ObjectError(
      'The PDF does not contain selectable text. It may be a scanned or protected document.'
    );
  }

  const ocrRaw = await runClientOcr(pdf, MAX_OCR_PAGES, opts?.onOcrProgress);
  if (ocrRaw.trim().length === 0) {
    throw new ObjectError(
      'The PDF does not contain selectable text and OCR could not extract readable content.'
    );
  }

  const auditedOcr = auditPlainText(ocrRaw, 1);
  return {
    text: auditedOcr.cleanText,
    securityFlags: [...allFlags, ...auditedOcr.flags],
    ocrUsed: true,
  };
}

/**
 * Extracts plain text from a PDF (client-side, no OCR).
 * Only works on PDFs with a real text layer; scanned images return empty string.
 */
export async function extractPdfText(
  fileOrBuffer: File | ArrayBuffer,
  maxPaginas = MAX_PAGINAS
): Promise<string> {
  const arrayBuffer =
    fileOrBuffer instanceof ArrayBuffer
      ? fileOrBuffer
      : await fileOrBuffer.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = Math.min(pdf.numPages, maxPaginas);
  const texts: string[] = [];

  for (let i = 1; i <= totalPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    texts.push(pageText);
  }

const fullText = texts.join('\n\n');
if (fullText.trim().length === 0) {
  throw new ObjectError(
    'The PDF does not contain selectable text. It may be a scanned or protected document.'
  );
}

return fullText;
}

export class ObjectError extends Error {
  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, ObjectError.prototype);
  }
}

/**
 * Renders the first page of a PDF to a JPEG Blob for use as a card thumbnail.
 * Returns null if rendering fails (e.g., encrypted PDF).
 */
export async function generateThumbnail(
  fileOrBuffer: File | ArrayBuffer
): Promise<Blob | null> {
  try {
    const arrayBuffer =
      fileOrBuffer instanceof ArrayBuffer
        ? fileOrBuffer
        : await fileOrBuffer.arrayBuffer();
    if (process.env.NODE_ENV !== 'production') console.log('[thumbnail] Starting PDF load, buffer size:', arrayBuffer.byteLength);
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    if (process.env.NODE_ENV !== 'production') console.log('[thumbnail] PDF loaded, pages:', pdf.numPages);
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.65 });
    if (process.env.NODE_ENV !== 'production') console.log('[thumbnail] Viewport:', viewport.width, 'x', viewport.height);

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.error('[thumbnail] Could not get 2d canvas context');
      return null;
    }

    await page.render({ canvasContext: ctx, viewport }).promise;
    if (process.env.NODE_ENV !== 'production') console.log('[thumbnail] Render complete');

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.8)
    );
    if (process.env.NODE_ENV !== 'production') console.log('[thumbnail] Blob result:', blob ? `${blob.size} bytes` : 'null');
    return blob;
  } catch (err) {
    console.error('[thumbnail] generateThumbnail failed:', err);
    return null;
  }
}
