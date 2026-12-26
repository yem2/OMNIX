'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

/**
 * i18n minimal, sans dépendance. L'app native (base.apk) embarque 88 langues de
 * ressources res/values-XX/strings.xml — on ne les reporte pas toutes ici (ce
 * sont des traductions d'Android, pas du texte web), mais on pose la structure
 * pour en ajouter facilement : un fichier JSON par langue dans src/lib/locales/,
 * et la clé apparaît dans SUPPORTED ci-dessous.
 */
export const SUPPORTED = ['fr', 'en', 'es', 'pt', 'ar'] as const;
export type Locale = (typeof SUPPORTED)[number];
export const DEFAULT_LOCALE: Locale = 'fr';
const STORAGE_KEY = 'omnix.locale';

// Dictionnaires chargés en dur (petits — le jour où ça grossit, passer à un
// chargement dynamique par import() par locale).
import fr from './locales/fr.json';
import en from './locales/en.json';
import es from './locales/es.json';
import pt from './locales/pt.json';
import ar from './locales/ar.json';
const DICTS: Record<Locale, Record<string, string>> = { fr, en, es, pt, ar };

function isSupported(l: string | null | undefined): l is Locale {
  return !!l && (SUPPORTED as readonly string[]).includes(l);
}

/** Langue du navigateur (ex. "fr-CA" → "fr"), repliée sur DEFAULT_LOCALE. */
export function browserLocale(): Locale {
  if (typeof navigator === 'undefined') return DEFAULT_LOCALE;
  const short = navigator.language?.slice(0, 2).toLowerCase();
  return isSupported(short) ? short : DEFAULT_LOCALE;
}

/** Locale actuelle : choix explicite (localStorage) sinon langue du navigateur. */
export function getLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return isSupported(saved) ? saved : browserLocale();
}

export function setLocale(l: Locale) {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, l);
}

export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  let s = DICTS[locale]?.[key] ?? DICTS[DEFAULT_LOCALE][key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, String(vars[k]));
  return s;
}

type Ctx = { locale: Locale; setLocale: (l: Locale) => void; t: (key: string, vars?: Record<string, string | number>) => string };
const I18nContext = createContext<Ctx>({ locale: DEFAULT_LOCALE, setLocale: () => {}, t: (k) => k });
export const useI18n = () => useContext(I18nContext);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setL] = useState<Locale>(DEFAULT_LOCALE);
  useEffect(() => setL(getLocale()), []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);
  const value = useMemo<Ctx>(() => ({
    locale,
    setLocale: (l) => { setLocale(l); setL(l); },
    t: (key, vars) => translate(locale, key, vars),
  }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
