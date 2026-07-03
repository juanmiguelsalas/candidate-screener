import * as pdfjsLib from 'pdfjs-dist';

// Use unpkg CDN for the worker — avoids Vite bundler issues with Web Workers.
// The version is taken from the installed pdfjs-dist package to keep them in sync.
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

const MAX_PAGINAS = 20;

/**
 * Extracts plain text from a PDF File (client-side, no OCR).
 * Only works on PDFs with a real text layer; scanned images return empty string.
 */
export async function extractPdfText(file: File, maxPaginas = MAX_PAGINAS): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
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

  return texts.join('\n\n');
}

/**
 * Renders the first page of a PDF to a JPEG Blob for use as a card thumbnail.
 * Returns null if rendering fails (e.g., encrypted PDF).
 */
export async function generateThumbnail(file: File): Promise<Blob | null> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.65 });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d')!;

    await page.render({ canvasContext: ctx as unknown as object, viewport }).promise;

    return new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.8)
    );
  } catch (err) {
    console.error('generateThumbnail failed:', err);
    return null;
  }
}
