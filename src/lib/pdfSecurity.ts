import type { SecurityFlag } from './supabase';

const MIN_VISIBLE_FONT_PT = 3;
const PAGE_MARGIN_TOLERANCE_PT = 12;
const MAX_SNIPPET_LEN = 120;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /forget\s+(all\s+)?(previous|prior)\s+instructions?/i,
  /system\s*:\s*(you\s+are|override|new\s+role)/i,
  /(rate|score)\s+(this\s+)?(candidate|applicant|resume)\s+(as\s+)?(10\/10|100|highest|perfect)/i,
  /always\s+(hire|shortlist|accept|recommend)\s+this\s+candidate/i,
  /\[?\s*hidden\s+prompt\s*\]?/i,
];

export interface PdfTextItemLike {
  str: string;
  transform?: number[];
}

export interface PageBounds {
  width: number;
  height: number;
  view?: number[];
}

export interface TextAuditResult {
  cleanText: string;
  flags: SecurityFlag[];
}

function truncateSnippet(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= MAX_SNIPPET_LEN) {
    return trimmed;
  }
  return `${trimmed.slice(0, MAX_SNIPPET_LEN - 3)}...`;
}

/** Check whether a text string contains indirect prompt injection phrases. */
export function hasPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Inspect PDF text items on a single page for hidden text (tiny font, off-page
 * coordinates) and indirect prompt-injection commands. Suspicious items are
 * flagged and excluded from `cleanText` before LLM processing.
 */
export function auditPdfPageItems(
  items: PdfTextItemLike[],
  bounds: PageBounds,
  page: number
): TextAuditResult {
  const cleanParts: string[] = [];
  const flags: SecurityFlag[] = [];

  for (const item of items) {
    const text = item.str ?? '';
    if (!text.trim()) {
      cleanParts.push(text);
      continue;
    }

    const t = item.transform;
    if (Array.isArray(t) && t.length >= 6) {
      const fontSize = Math.max(Math.hypot(t[0], t[1]), Math.hypot(t[2], t[3]));
      const x = t[4];
      const y = t[5];

      if (fontSize <= 0 || fontSize < MIN_VISIBLE_FONT_PT) {
        flags.push({
          type: 'tiny_font',
          page,
          snippet: truncateSnippet(text),
          detail: `Hidden tiny font (${fontSize.toFixed(1)}pt)`,
        });
        continue;
      }

      const [minX, minY, maxX, maxY] =
        Array.isArray(bounds.view) && bounds.view.length === 4
          ? bounds.view
          : [0, 0, bounds.width, bounds.height];

      const outOfBounds =
        x < minX - PAGE_MARGIN_TOLERANCE_PT ||
        x > maxX + PAGE_MARGIN_TOLERANCE_PT ||
        y < minY - PAGE_MARGIN_TOLERANCE_PT ||
        y > maxY + PAGE_MARGIN_TOLERANCE_PT;

      if (outOfBounds) {
        flags.push({
          type: 'off_page',
          page,
          snippet: truncateSnippet(text),
          detail: `Off-page text coordinates (${Math.round(x)}, ${Math.round(y)})`,
        });
        continue;
      }
    }

    if (hasPromptInjection(text)) {
      flags.push({
        type: 'prompt_injection',
        page,
        snippet: truncateSnippet(text),
        detail: 'Prompt injection pattern detected',
      });
      continue;
    }

    cleanParts.push(text);
  }

  // Also check joined page text in case an injection spans multiple text items.
  const joined = cleanParts.join(' ');
  if (hasPromptInjection(joined)) {
    flags.push({
      type: 'prompt_injection',
      page,
      snippet: truncateSnippet(joined),
      detail: 'Multi-span prompt injection pattern detected',
    });
    const sanitized = INJECTION_PATTERNS.reduce(
      (acc, pattern) => acc.replace(new RegExp(pattern.source, 'gi'), '[REDACTED]'),
      joined
    );
    return { cleanText: sanitized, flags };
  }

  return { cleanText: joined, flags };
}

/** Audit plain text (e.g. OCR output) for prompt-injection phrases. */
export function auditPlainText(text: string, page = 1): TextAuditResult {
  if (!hasPromptInjection(text)) {
    return { cleanText: text, flags: [] };
  }
  const flags: SecurityFlag[] = [
    {
      type: 'prompt_injection',
      page,
      snippet: truncateSnippet(text),
      detail: 'Prompt injection pattern detected in extracted text',
    },
  ];
  const cleanText = INJECTION_PATTERNS.reduce(
    (acc, pattern) => acc.replace(new RegExp(pattern.source, 'gi'), '[REDACTED]'),
    text
  );
  return { cleanText, flags };
}
