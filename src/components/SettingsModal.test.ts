import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('SettingsModal persistence', () => {
  it('uses save_user_ai_settings RPC instead of direct table upsert (avoids 403 on restricted columns)', () => {
    const modalPath = path.resolve(process.cwd(), 'src/components/SettingsModal.tsx');
    const source = fs.readFileSync(modalPath, 'utf8');

    assert.equal(
      source.includes('.from("user_settings").upsert('),
      false,
      'SettingsModal must not call direct user_settings upsert due to restricted SELECT on key columns'
    );
    assert.equal(
      source.includes('.rpc("save_user_ai_settings"'),
      true,
      'SettingsModal must persist settings via save_user_ai_settings RPC'
    );
  });
});
