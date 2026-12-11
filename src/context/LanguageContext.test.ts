import test from 'node:test';
import assert from 'node:assert/strict';
import { translations } from './LanguageContext';
import { LANDING_COPY } from './locales/landingPageLocales';
import { LEGAL_CONTENT } from './locales/legalLocales';
import {
  getLanguageAiName,
  getLocaleTag,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
} from '../lib/i18n';

test('i18n helpers', () => {
  assert.equal(LANGUAGE_OPTIONS.length, 5);
  assert.equal(isSupportedLanguage('en'), true);
  assert.equal(isSupportedLanguage('it'), true);
  assert.equal(isSupportedLanguage('es'), true);
  assert.equal(isSupportedLanguage('fr'), true);
  assert.equal(isSupportedLanguage('de'), true);
  assert.equal(isSupportedLanguage('pt'), false);
  assert.equal(isSupportedLanguage(null), false);

  assert.equal(getLocaleTag('es'), 'es-ES');
  assert.equal(getLocaleTag('fr'), 'fr-FR');
  assert.equal(getLocaleTag('de'), 'de-DE');
  assert.equal(getLocaleTag('unknown'), 'en-US');

  assert.equal(getLanguageAiName('es'), 'Spanish');
  assert.equal(getLanguageAiName('fr'), 'French');
  assert.equal(getLanguageAiName('de'), 'German');
  assert.equal(getLanguageAiName('it'), 'Italian');
  assert.equal(getLanguageAiName('unknown'), 'English');
});

test('all locales share identical non-empty translation keys', () => {
  const enKeys = Object.keys(translations.en).sort();
  assert.ok(enKeys.length > 0);

  for (const { code } of LANGUAGE_OPTIONS) {
    const dict = translations[code];
    assert.ok(dict, `Missing translations for ${code}`);
    assert.deepEqual(Object.keys(dict).sort(), enKeys, `Key mismatch in ${code}`);

    for (const key of enKeys) {
      const value = dict[key as keyof typeof dict];
      assert.equal(typeof value, 'string', `Non-string value for ${code}.${key}`);
      assert.ok(value.trim().length > 0, `Empty value for ${code}.${key}`);
    }

    assert.ok(LANDING_COPY[code], `Missing LANDING_COPY for ${code}`);
    assert.ok(LEGAL_CONTENT[code], `Missing LEGAL_CONTENT for ${code}`);
  }
});
