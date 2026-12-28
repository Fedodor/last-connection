import en from './locales/en.json' with { type: 'json' };
import ru from './locales/ru.json' with { type: 'json' };
import es from './locales/es.json' with { type: 'json' };
import ca from './locales/ca.json' with { type: 'json' };

export const messages = { en, ru, es, ca };
export const languages = { es: 'Español', ca: 'Català', en: 'English', ru: 'Русский' };
const key = 'last-connection.language';

export function resolveLanguage(preferred, browsers) {
  for (const tag of [preferred, ...browsers]) {
    const code = tag?.toLowerCase().split('-')[0];
    if (Object.hasOwn(messages, code)) return code;
  }
  return 'ru';
}

export function initialLanguage() {
  let stored;
  try {
    stored = localStorage.getItem(key);
  } catch {
    /* Storage is optional. */
  }
  return resolveLanguage(stored, navigator.languages);
}

export function saveLanguage(code) {
  try {
    localStorage.setItem(key, code);
  } catch {
    /* Keep the selection for this page. */
  }
}
