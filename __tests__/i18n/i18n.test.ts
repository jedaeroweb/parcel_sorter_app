import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  LANGUAGES,
  LANGUAGE_FLAGS,
  LANGUAGE_NAMES,
  LANGUAGE_STORAGE_KEY,
  detectDeviceLanguage,
  getLanguage,
  getLanguagePreference,
  isLanguagePreference,
  loadLanguagePreference,
  matchLanguage,
  setLanguagePreference,
  subscribeLanguage,
  t,
} from '../../src/i18n';
import de from '../../src/i18n/locales/de';
import en from '../../src/i18n/locales/en';
import es from '../../src/i18n/locales/es';
import fr from '../../src/i18n/locales/fr';
import ja from '../../src/i18n/locales/ja';
import ko from '../../src/i18n/locales/ko';
import pt from '../../src/i18n/locales/pt';
import ru from '../../src/i18n/locales/ru';
import zh from '../../src/i18n/locales/zh';

const ALL = [
  ['ko', ko],
  ['en', en],
  ['ja', ja],
  ['zh', zh],
  ['fr', fr],
  ['de', de],
  ['es', es],
  ['pt', pt],
  ['ru', ru],
] as const;

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
  clear: () => Promise<void>;
};

beforeEach(async () => {
  await storage.clear();
  storage.getItem.mockClear();
  storage.setItem.mockClear();
  setLanguagePreference('ko', {persist: false});
});

describe('번역 파일', () => {
  const koKeys = Object.keys(ko).sort();

  it.each(ALL.filter(([name]) => name !== 'ko'))('%s 는 한국어와 같은 키를 모두 가진다', (_name, messages) => {
    expect(Object.keys(messages).sort()).toEqual(koKeys);
  });

  it.each(ALL)('%s 에 빈 문장이 없다', (_name, messages) => {
    for (const [key, value] of Object.entries(messages)) {
      expect({key, ok: typeof value === 'string' && value.trim().length > 0}).toEqual({
        key,
        ok: true,
      });
    }
  });
});

describe('언어 목록', () => {
  it('9개 언어를 지원하고 모두 번역/이름/국기가 있다', () => {
    expect([...LANGUAGES]).toEqual(['ko', 'en', 'ja', 'zh', 'fr', 'de', 'es', 'pt', 'ru']);

    for (const lang of LANGUAGES) {
      expect(LANGUAGE_NAMES[lang]).toBeTruthy();
      expect(LANGUAGE_FLAGS[lang]).toBeTruthy();
    }
  });

  it('영어는 미국 국기, 포르투갈어는 브라질 국기', () => {
    expect(LANGUAGE_FLAGS.en).toBe('🇺🇸');
    expect(LANGUAGE_FLAGS.pt).toBe('🇧🇷');
    expect(LANGUAGE_FLAGS.ko).toBe('🇰🇷');
    expect(LANGUAGE_FLAGS.fr).toBe('🇫🇷');
    expect(LANGUAGE_FLAGS.de).toBe('🇩🇪');
    expect(LANGUAGE_FLAGS.es).toBe('🇪🇸');
    expect(LANGUAGE_FLAGS.ru).toBe('🇷🇺');
  });
});

describe('matchLanguage', () => {
  it.each([
    ['ko', 'ko'],
    ['ko-KR', 'ko'],
    ['ko_KR', 'ko'],
    ['en-US', 'en'],
    ['EN-gb', 'en'],
    ['ja-JP', 'ja'],
    ['zh-Hans-CN', 'zh'],
    ['zh_TW', 'zh'],
    ['fr-FR', 'fr'],
    ['fr-CA', 'fr'],
    ['de-DE', 'de'],
    ['de_AT', 'de'],
    ['es-ES', 'es'],
    ['es-MX', 'es'],
    ['pt-BR', 'pt'],
    ['pt-PT', 'pt'],
    ['ru-RU', 'ru'],
    ['ru_UA', 'ru'],
  ])('%s → %s', (locale, lang) => {
    expect(matchLanguage(locale)).toBe(lang);
  });

  it.each([['it-IT'], ['tr'], [''], [null], [undefined]])(
    '지원하지 않으면 null (%s)',
    locale => {
      expect(matchLanguage(locale)).toBeNull();
    },
  );
});

describe('detectDeviceLanguage', () => {
  it('선호 목록에서 처음 지원되는 언어', () => {
    expect(detectDeviceLanguage(['ja-JP', 'ko-KR'])).toBe('ja');
    expect(detectDeviceLanguage(['it-IT', 'ko-KR'])).toBe('ko');
    expect(detectDeviceLanguage(['pt-BR', 'en-US'])).toBe('pt');
  });

  it('지원하는 언어가 없으면 영어', () => {
    expect(detectDeviceLanguage(['it-IT', 'tr-TR'])).toBe('en');
    expect(detectDeviceLanguage([])).toBe('en');
  });

  it('인자 없이 불러도 지원 언어 중 하나', () => {
    expect(LANGUAGES).toContain(detectDeviceLanguage());
  });
});

describe('t', () => {
  it('현재 언어로 번역한다', () => {
    expect(t('startGame')).toBe('게임 시작');

    setLanguagePreference('en', {persist: false});
    expect(t('startGame')).toBe('Start Game');

    setLanguagePreference('ja', {persist: false});
    expect(t('startGame')).toBe('ゲームスタート');

    setLanguagePreference('zh', {persist: false});
    expect(t('startGame')).toBe('开始游戏');

    setLanguagePreference('fr', {persist: false});
    expect(t('startGame')).toBe('Jouer');

    setLanguagePreference('de', {persist: false});
    expect(t('startGame')).toBe('Spiel starten');

    setLanguagePreference('es', {persist: false});
    expect(t('startGame')).toBe('Empezar');

    setLanguagePreference('pt', {persist: false});
    expect(t('startGame')).toBe('Começar');

    setLanguagePreference('ru', {persist: false});
    expect(t('startGame')).toBe('Начать игру');
  });

  it('없는 키는 키 그대로', () => {
    setLanguagePreference('en', {persist: false});
    expect(t('no_such_key')).toBe('no_such_key');
  });

  it('{name} 자리를 바꿔 넣는다', () => {
    expect(t('Hello {name}, {n}', {name: '택배', n: 3})).toBe('Hello 택배, 3');
    expect(t('keep {missing}', {name: 'x'})).toBe('keep {missing}');
  });

  it('스테이지 클리어 문구처럼 동적 키도 번역된다', () => {
    setLanguagePreference('en', {persist: false});
    expect(t('stage_clear_1')).toBe(en.stage_clear_1);
  });
});

describe('setLanguagePreference', () => {
  it('바꾸면 저장하고 구독자에게 알린다', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeLanguage(listener);

    setLanguagePreference('en');

    expect(getLanguage()).toBe('en');
    expect(getLanguagePreference()).toBe('en');
    expect(storage.setItem).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY, 'en');
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    setLanguagePreference('ja');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('같은 언어로 바꾸면 다시 그리지 않는다', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeLanguage(listener);

    setLanguagePreference('ko', {persist: false});
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
  });

  it("고른 적이 없을 때('system')는 기기 언어를 쓴다", () => {
    setLanguagePreference('system');

    expect(getLanguagePreference()).toBe('system');
    expect(getLanguage()).toBe(detectDeviceLanguage());
    expect(storage.setItem).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY, 'system');
  });

  it('persist: false 면 저장하지 않는다', () => {
    setLanguagePreference('en', {persist: false});
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});

describe('loadLanguagePreference', () => {
  it('저장된 언어를 불러온다', async () => {
    await storage.setItem(LANGUAGE_STORAGE_KEY, 'ja');
    storage.setItem.mockClear();

    await loadLanguagePreference();

    expect(getLanguage()).toBe('ja');
    // 불러오기만 하고 다시 저장하지는 않는다
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('저장된 값이 없거나 이상하면 그대로 둔다', async () => {
    await loadLanguagePreference();
    expect(getLanguage()).toBe('ko');

    await storage.setItem(LANGUAGE_STORAGE_KEY, 'klingon');
    await loadLanguagePreference();
    expect(getLanguage()).toBe('ko');
  });

  it('저장소 오류가 나도 앱이 멈추지 않는다', async () => {
    storage.getItem.mockRejectedValueOnce(new Error('disk'));
    await expect(loadLanguagePreference()).resolves.toBeUndefined();
    expect(getLanguage()).toBe('ko');
  });
});

describe('isLanguagePreference', () => {
  it('지원 언어와 system 만 허용', () => {
    expect(isLanguagePreference('system')).toBe(true);
    for (const lang of LANGUAGES) {
      expect(isLanguagePreference(lang)).toBe(true);
    }
    expect(isLanguagePreference('it')).toBe(false);
    expect(isLanguagePreference(null)).toBe(false);
  });
});
