import 'expo-sqlite/localStorage/install';
import { getLocales } from 'expo-localization';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { CategorySlug, DesignStyle, UnitType } from '@ar-interior/shared-types';
import { translateProductDescription, translateProductTitle } from './catalog';
import { en, type Messages } from './en';
import { translateError } from './errors';
import { ka } from './ka';
import { dateLocale, isLocale, LOCALE_STORAGE_KEY, type Locale } from './locale';
import { translate, type TranslateVars } from './translate';

const MESSAGES: Record<Locale, Messages> = { en, ka };

type I18nValue = {
  locale: Locale;
  messages: Messages;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: TranslateVars) => string;
  te: (message: string) => string;
  productTitle: (id: string, fallback: string) => string;
  productDescription: (id: string, fallback: string) => string;
  categoryName: (slug: CategorySlug | 'all', fallback: string) => string;
  unitName: (unit: UnitType) => string;
  styleName: (style: DesignStyle) => string;
  bundleTitle: (style: DesignStyle, fallback: string) => string;
  formatDate: (date: Date) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

const deviceLocale = (): Locale => {
  try {
    const code = getLocales()[0]?.languageCode;
    return code === 'ka' ? 'ka' : 'en';
  } catch {
    return 'en';
  }
};

const readStoredLocale = (): Locale | null => {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(stored) ? stored : null;
  } catch {
    return null;
  }
};

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale() ?? deviceLocale());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Persistence is best-effort; the in-memory choice still applies.
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale === 'ka' ? 'ka' : 'en';
    }
  }, [locale]);

  const value = useMemo<I18nValue>(() => {
    const messages = MESSAGES[locale];
    return {
      locale,
      messages,
      setLocale,
      t: (key, vars) => translate(messages, key, vars),
      te: (message) => translateError(messages, message),
      productTitle: (id, fallback) => translateProductTitle(locale, id, fallback),
      productDescription: (id, fallback) => translateProductDescription(locale, id, fallback),
      categoryName: (slug, fallback) => messages.categories[slug] ?? fallback,
      unitName: (unit) => messages.units[unit],
      styleName: (style) => messages.ai.styles[style],
      bundleTitle: (style, fallback) => messages.ai.bundles[style] ?? fallback,
      formatDate: (date) => date.toLocaleDateString(dateLocale(locale)),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = (): I18nValue => {
  const value = useContext(I18nContext);
  if (value === null) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return value;
};
