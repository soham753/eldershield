import type { LanguageCode } from '../types/api';
import { bn } from './bn';
import { en } from './en';
import { gu } from './gu';
import { hi } from './hi';
import { mr } from './mr';
import { ta } from './ta';

export const STRINGS: Record<LanguageCode, typeof en> = {
  gu,
  hi,
  en,
  mr,
  ta,
  bn,
};

export const LANGUAGE_LABELS: Record<
  LanguageCode,
  { native: string; short: string; greeting: string; locale: string }
> = {
  gu: {
    native: 'ગુજરાતી',
    short: 'ગુજ',
    greeting: 'સાદર પ્રણામ',
    locale: 'gu-IN',
  },
  hi: {
    native: 'हिन्दी',
    short: 'हिं',
    greeting: 'नमस्ते',
    locale: 'hi-IN',
  },
  en: {
    native: 'English',
    short: 'EN',
    greeting: 'Welcome',
    locale: 'en-IN',
  },
  mr: {
    native: 'मराठी',
    short: 'मरा',
    greeting: 'नमस्कार',
    locale: 'mr-IN',
  },
  ta: {
    native: 'தமிழ்',
    short: 'தமி',
    greeting: 'வணக்கம்',
    locale: 'ta-IN',
  },
  bn: {
    native: 'বাংলা',
    short: 'বাং',
    greeting: 'নমস্কার',
    locale: 'bn-IN',
  },
};

export function formatTemplate(template: string, params: Record<string, string>): string {
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return out;
}

export function getGreeting(language: LanguageCode, elderName?: string): string {
  const t = STRINGS[language];
  const trimmed = elderName?.trim();
  if (trimmed) {
    return formatTemplate(t.greetingWithName, { name: trimmed });
  }
  return t.greetingWithoutName;
}

export function translateCategory(category: string, language: LanguageCode): string {
  const t = STRINGS[language];
  const normalized = category.toLowerCase();
  return t.categories[normalized] || t.categories.unknown || category.replace(/_/g, ' ');
}

export function translateIndicator(name: string, language: LanguageCode): string {
  const t = STRINGS[language];
  const normalized = name.trim().toLowerCase();
  return t.indicators[normalized] || name;
}

export function translateRelationship(relation: string | null | undefined, language: LanguageCode): string {
  if (!relation) return '';
  const t = STRINGS[language];
  const lower = relation.toLowerCase();
  if (lower.includes('son')) return t.relationships.Son;
  if (lower.includes('daughter')) return t.relationships.Daughter;
  if (lower.includes('spouse')) return t.relationships.Spouse;
  if (lower.includes('friend')) return t.relationships.Friend;
  return t.relationships[relation] || relation;
}

export function formatContactDisplayName(name: string, language: LanguageCode): string {
  if (language === 'en') return name;
  // Remove English relationship parenthetical suffix like " (Son)" since localized relation is displayed
  return name.replace(/\s*\((Son|Daughter|Spouse|Friend)\)/gi, '').trim();
}

export function cleanLocalizedText(text: string, _language: LanguageCode): string {
  return text.trim();
}

export function formatLocalizedDate(
  dateInput: string | Date,
  language: LanguageCode,
  useLocalizedNumerals = false,
): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';

  const baseLocale = LANGUAGE_LABELS[language].locale;
  const locale = useLocalizedNumerals ? baseLocale : `${baseLocale}-u-nu-latn`;

  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: language === 'en',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}
