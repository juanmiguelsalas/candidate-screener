import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractEmailsFromText, findDuplicateMatch } from './duplicates';
import type { DocumentRow } from './supabase';

function makeDoc(overrides: Partial<DocumentRow>): DocumentRow {
  return {
    id: 'doc-1',
    user_id: 'user-1',
    file_name: 'cv.pdf',
    storage_path: 'user-1/cv.pdf',
    thumbnail_path: null,
    status: 'done',
    campos: null,
    selected: false,
    stage: 'new',
    error_message: null,
    job_profile_id: 'job-1',
    file_hash: null,
    cv_version: 1,
    screening_answers: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('duplicate detection', () => {
  it('extracts unique normalized emails from PDF text', () => {
    const emails = extractEmailsFromText('Contact: Ana@Example.com or ana@example.com / dev@test.io');
    assert.deepEqual(emails, ['ana@example.com', 'dev@test.io']);
  });

  it('prioritizes hash match over email and filename', () => {
    const existing = [
      makeDoc({ id: 'by-name', file_name: 'resume.pdf' }),
      makeDoc({ id: 'by-hash', file_name: 'other.pdf', file_hash: 'abc123' }),
    ];
    const match = findDuplicateMatch({
      fileName: 'resume.pdf',
      fileHash: 'abc123',
      extractedEmails: [],
      existingDocs: existing,
    });
    assert.equal(match?.document.id, 'by-hash');
    assert.equal(match?.reason, 'hash');
  });

  it('matches by email when hash differs (updated CV)', () => {
    const existing = [
      makeDoc({
        id: 'by-email',
        file_name: 'old.pdf',
        file_hash: 'old-hash',
        campos: { email: 'candidate@mail.com' },
      }),
    ];
    const match = findDuplicateMatch({
      fileName: 'new_v2.pdf',
      fileHash: 'new-hash',
      extractedEmails: ['candidate@mail.com'],
      existingDocs: existing,
    });
    assert.equal(match?.document.id, 'by-email');
    assert.equal(match?.reason, 'email');
  });
});
