export const LOCALES = ['en', 'ka'] as const;

export type Locale = (typeof LOCALES)[number];

export const LOCALE_STORAGE_KEY = 'ar-interior.locale';

export const isLocale = (value: string | null | undefined): value is Locale =>
  value === 'en' || value === 'ka';

export const dateLocale = (locale: Locale): string => (locale === 'ka' ? 'ka-GE' : 'en-US');
