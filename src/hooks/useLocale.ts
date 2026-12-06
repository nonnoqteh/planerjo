import { useCallback, useEffect, useState } from 'react';

export type AppLocale = 'fa' | 'en';

export const LOCALE_STORAGE_KEY = 'deep-ocean-language';
const LOCALE_EVENT = 'planerjo-locale-change';

export function getStoredLocale(): AppLocale {
  if (typeof window === 'undefined') return 'fa';
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === 'en' ? 'en' : 'fa';
  } catch {
    return 'fa';
  }
}

export function useLocale(syncDocumentDir = true) {
  const [locale, setLocaleState] = useState<AppLocale>(getStoredLocale);

  useEffect(() => {
    const onCustom = (e: Event) => {
      const next = (e as CustomEvent<AppLocale>).detail;
      if (next === 'fa' || next === 'en') {
        setLocaleState(next);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCALE_STORAGE_KEY) {
        setLocaleState(e.newValue === 'en' ? 'en' : 'fa');
      }
    };
    window.addEventListener(LOCALE_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOCALE_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!syncDocumentDir || typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'fa' ? 'rtl' : 'ltr';
  }, [locale, syncDocumentDir]);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent<AppLocale>(LOCALE_EVENT, { detail: next }));
  }, []);

  return { locale, setLocale };
}
