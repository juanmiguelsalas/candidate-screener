import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Document deletion', () => {
  it('deletes documents through /api/documents/delete instead of PostgREST', () => {
    const hookPath = path.resolve(process.cwd(), 'src/hooks/useCandidates.ts');
    const source = fs.readFileSync(hookPath, 'utf8');

    assert.equal(
      source.includes('fetch("/api/documents/delete"'),
      true,
      'useCandidates must call /api/documents/delete'
    );
    assert.equal(
      source.includes('.from("documents").delete()'),
      false,
      'useCandidates must not call PostgREST documents.delete() directly'
    );
    assert.equal(
      source.includes('setDeleteError('),
      true,
      'useCandidates must surface delete errors via dedicated deleteError state'
    );
    const removeBlock = source.slice(source.indexOf('async function remove('));
    assert.equal(
      removeBlock.includes('setCandidatesError('),
      false,
      'remove() must not overwrite candidatesError (which hides the candidate list)'
    );
  });

  it('provides /api/documents/delete route with auth, ownership check, and S3 cleanup', () => {
    const routePath = path.resolve(
      process.cwd(),
      'src/app/api/documents/delete/route.ts'
    );
    assert.equal(fs.existsSync(routePath), true, 'delete route must exist');

    const source = fs.readFileSync(routePath, 'utf8');
    assert.equal(source.includes('requireSessionUser'), true);
    assert.equal(source.includes('getServiceBackend'), true);
    assert.equal(source.includes('DeleteObjectCommand'), true);
    assert.equal(
      source.includes('Only the uploader or an admin can delete this document.'),
      true,
      '403 response should explain ownership/admin requirement'
    );
  });
});
