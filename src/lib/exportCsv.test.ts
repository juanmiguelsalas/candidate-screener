import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csvEscape } from './exportCsv';

describe('csvEscape', () => {
  it('neutralizes CSV formula injection prefixes', () => {
    assert.equal(csvEscape('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(csvEscape('+cmd|calc'), "'+cmd|calc");
    assert.equal(csvEscape('-1+1'), "'-1+1");
    assert.equal(csvEscape('@SUM(1,2)'), '"@SUM(1,2)"'.replace('"@', `"'@`));
    assert.equal(csvEscape('\tcmd'), "'\tcmd");
  });

  it('quotes values containing commas, quotes, or newlines', () => {
    assert.equal(csvEscape('React, Node'), '"React, Node"');
    assert.equal(csvEscape('Say "hi"'), '"Say ""hi"""');
  });
});
