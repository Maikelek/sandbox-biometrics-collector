import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import sk from './sk.json';

const STORAGE_KEY = 'sbc:lang';
const SUPPORTED = ['en', 'sk'];

const readStoredLanguage = () => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(stored)) return stored;
  } catch {
  }
  const browser = (navigator.language || 'en').slice(0, 2).toLowerCase();
  return SUPPORTED.includes(browser) ? browser : 'en';
};

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    sk: { translation: sk },
  },
  lng: readStoredLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

const applyLanguage = (lng) => {
  document.documentElement.lang = lng;
  try {
    window.localStorage.setItem(STORAGE_KEY, lng);
  } catch {
  }
};

applyLanguage(i18n.language);
i18n.on('languageChanged', applyLanguage);

export default i18n;
