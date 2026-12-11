import type { DocumentRow } from './supabase';

export type DuplicateReason = 'hash' | 'email' | 'filename';

export interface DuplicateMatch {
  document: DocumentRow;
  reason: DuplicateReason;
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

/** Compute lowercase SHA-256 hex digest of a file buffer. */
export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Extract normalized unique email addresses from raw PDF text. */
export function extractEmailsFromText(text: string): string[] {
  const matches = text.match(EMAIL_REGEX);
  if (!matches) {
    return [];
  }
  const unique = new Set(matches.map((m) => m.trim().toLowerCase()));
  return Array.from(unique);
}

/** Match a candidate file against existing documents by hash, email, or filename. */
export function findDuplicateMatch(params: {
  fileName: string;
  fileHash: string;
  extractedEmails: string[];
  existingDocs: DocumentRow[];
}): DuplicateMatch | null {
  const { fileName, fileHash, extractedEmails, existingDocs } = params;

  for (const doc of existingDocs) {
    if (doc.file_hash && doc.file_hash === fileHash) {
      return { document: doc, reason: 'hash' };
    }
  }

  if (extractedEmails.length > 0) {
    for (const doc of existingDocs) {
      const docEmail = doc.campos?.email?.trim().toLowerCase();
      if (docEmail && extractedEmails.includes(docEmail)) {
        return { document: doc, reason: 'email' };
      }
    }
  }

  const normalizedFileName = fileName.trim().toLowerCase();
  for (const doc of existingDocs) {
    if (doc.file_name.trim().toLowerCase() === normalizedFileName) {
      return { document: doc, reason: 'filename' };
    }
  }

  return null;
}
