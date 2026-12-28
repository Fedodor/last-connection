import test from 'node:test';
import assert from 'node:assert/strict';
import { languages, messages, resolveLanguage } from '../src/i18n.js';

test('saved language takes priority over supported browser languages', () => {
  assert.equal(resolveLanguage('en', ['ca-ES']), 'en');
  assert.equal(resolveLanguage('invalid', ['fr', 'ca-ES', 'es']), 'ca');
  assert.equal(resolveLanguage(null, ['ES-mx']), 'es');
  assert.equal(resolveLanguage(undefined, ['de']), 'ru');
});

test('translations cover every message and preserve placeholders', () => {
  const placeholders = (s) => (s.match(/[{][a-z]+[}]/gi) ?? []).sort();
  for (const lang of Object.keys(languages)) {
    const dict = messages[lang];
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(messages.en).sort());
    for (const [key, value] of Object.entries(dict)) {
      assert.ok(value.trim(), lang + '.' + key);
      assert.deepEqual(placeholders(value), placeholders(messages.en[key]), lang + '.' + key);
    }
  }
});
