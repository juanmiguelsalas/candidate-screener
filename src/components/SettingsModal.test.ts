import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('SettingsModal persistence', () => {
  it('persists settings through /api/settings instead of PostgREST', () => {
    const modalPath = path.resolve(process.cwd(), 'src/components/SettingsModal.tsx');
    const source = fs.readFileSync(modalPath, 'utf8');

    assert.equal(
      source.includes('fetch("/api/settings"'),
      true,
      'SettingsModal must call /api/settings'
    );
    assert.equal(
      source.includes('.rpc("save_user_ai_settings"'),
      false,
      'SettingsModal must not call PostgREST save_user_ai_settings RPC'
    );
  });
});
