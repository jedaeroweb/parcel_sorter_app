/*
 * 다국어.
 *  - 메뉴에서 언어를 고른 적이 없으면 기기 언어를 따른다 (지원하지 않는 언어면 영어).
 *  - 메뉴에서 고른 언어는 AsyncStorage 에 저장해서 다음 실행에도 쓴다.
 *  - 화면은 useLanguage() 로 구독해서 언어가 바뀌면 다시 그린다.
 *  - 게임 엔진처럼 React 밖의 코드도 t() 를 그대로 쓰면 된다.
 */

import {useSyncExternalStore} from 'react';
import {I18nManager, Platform, Settings} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import de from './locales/de';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import ja from './locales/ja';
import ko, {type MessageKey, type Messages} from './locales/ko';
import pt from './locales/pt';
import ru from './locales/ru';
import zh from './locales/zh';

export type {MessageKey};

export const LANGUAGES = ['ko', 'en', 'ja', 'zh', 'fr', 'de', 'es', 'pt', 'ru'] as const;

export type Language = (typeof LANGUAGES)[number];

/* 'system' = 기기 언어 따르기 (메뉴에서 고른 적이 없을 때) */
export type LanguagePreference = Language | 'system';

/* 메뉴에 보여줄 이름 (각 언어로 표기) */
export const LANGUAGE_NAMES: Record<Language, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  pt: 'Português',
  ru: 'Русский',
};

/* 메뉴에서 이름 앞에 붙이는 국기 (영어는 미국, 포르투갈어는 브라질) */
export const LANGUAGE_FLAGS: Record<Language, string> = {
  ko: '🇰🇷',
  en: '🇺🇸',
  ja: '🇯🇵',
  zh: '🇨🇳',
  fr: '🇫🇷',
  de: '🇩🇪',
  es: '🇪🇸',
  pt: '🇧🇷',
  ru: '🇷🇺',
};

const MESSAGES: Record<Language, Messages> = {ko, en, ja, zh, fr, de, es, pt, ru};

const DEFAULT_LANGUAGE: Language = 'en';

export const LANGUAGE_STORAGE_KEY = 'parcel_sorter.language';

// ============================================================
// 기기 언어
// ============================================================

/* 'ko-KR', 'ko_KR', 'zh-Hans-CN' → 'ko', 'zh'. 지원하지 않으면 null */
export function matchLanguage(locale: string | null | undefined): Language | null {
  if (!locale) {
    return null;
  }

  const base = locale.replace('_', '-').split('-')[0].toLowerCase();

  return (LANGUAGES as readonly string[]).includes(base) ? (base as Language) : null;
}

/* 기기가 선호하는 언어 목록 (앞쪽일수록 우선) */
function readDeviceLocales(): string[] {
  const locales: string[] = [];

  try {
    if (Platform.OS === 'ios') {
      const preferred = Settings.get('AppleLanguages');

      if (Array.isArray(preferred)) {
        locales.push(...preferred.filter(l => typeof l === 'string'));
      }

      const appleLocale = Settings.get('AppleLocale');

      if (typeof appleLocale === 'string') {
        locales.push(appleLocale);
      }
    } else {
      const id = (I18nManager as any).getConstants?.()?.localeIdentifier;

      if (typeof id === 'string') {
        locales.push(id);
      }
    }
  } catch {
    // 네이티브 값을 못 읽으면 Intl 로 대신한다
  }

  try {
    locales.push(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    // Intl 없음
  }

  return locales;
}

export function detectDeviceLanguage(locales: string[] = readDeviceLocales()): Language {
  for (const locale of locales) {
    const lang = matchLanguage(locale);

    if (lang) {
      return lang;
    }
  }

  return DEFAULT_LANGUAGE;
}

// ============================================================
// 현재 언어 (구독 가능한 저장소)
// ============================================================

let preference: LanguagePreference = 'system';
let language: Language = detectDeviceLanguage();

const listeners = new Set<() => void>();

export function getLanguage(): Language {
  return language;
}

export function getLanguagePreference(): LanguagePreference {
  return preference;
}

export function isLanguagePreference(value: unknown): value is LanguagePreference {
  return value === 'system' || (LANGUAGES as readonly unknown[]).includes(value);
}

export function setLanguagePreference(
  next: LanguagePreference,
  {persist = true}: {persist?: boolean} = {},
) {
  preference = next;

  const nextLanguage = next === 'system' ? detectDeviceLanguage() : next;
  const changed = nextLanguage !== language;

  language = nextLanguage;

  if (persist) {
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, next).catch(() => {
      // 저장 실패해도 이번 실행에서는 바뀐 언어를 쓴다
    });
  }

  if (changed) {
    listeners.forEach(listener => listener());
  }
}

/* 앱 시작 시 한 번: 저장된 언어 설정을 불러온다 */
export async function loadLanguagePreference() {
  try {
    const saved = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);

    if (isLanguagePreference(saved)) {
      setLanguagePreference(saved, {persist: false});
    }
  } catch {
    // 저장소를 못 읽으면 기기 언어 그대로
  }
}

export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/* 컴포넌트에서 호출하면 언어가 바뀔 때 다시 그려진다 */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

// ============================================================
// 번역
// ============================================================

/**
 * 키에 해당하는 현재 언어 문장. 없으면 한국어(기준 언어), 그래도 없으면 키 그대로.
 * params 를 주면 {name} 자리를 바꿔 넣는다.
 */
export function t(key: MessageKey | (string & {}), params?: Record<string, string | number>) {
  const table = MESSAGES[language] as Record<string, string>;
  const base = ko as Record<string, string>;

  let text = table[key] ?? base[key] ?? key;

  if (params) {
    text = text.replace(/\{(\w+)\}/g, (match, name) =>
      name in params ? String(params[name]) : match,
    );
  }

  return text;
}
