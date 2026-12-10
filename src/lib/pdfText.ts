import * as pdfjsLib from 'pdfjs-dist';

// Worker is served from /public to avoid a runtime CDN dependency.
// Keep it in sync with the installed pdfjs-dist version via the postinstall script.
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';


const MAX_PAGINAS = 20;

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
