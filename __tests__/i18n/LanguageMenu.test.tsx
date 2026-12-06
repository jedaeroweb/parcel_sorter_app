import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';

import LanguageMenu from '../../src/LanguageMenu';
import Rankings from '../../src/Rankings';
import {fetchLeaderboard} from '../../src/api/ranking';
import {getLanguage, getLanguagePreference, setLanguagePreference} from '../../src/i18n';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));

jest.mock('../../src/api/ranking', () => {
  const actual = jest.requireActual('../../src/api/ranking');
  return {...actual, fetchLeaderboard: jest.fn()};
});

const texts = (root: ReactTestRenderer.ReactTestRenderer) =>
  root.root.findAllByType(Text).map(n => [].concat(n.props.children).join(''));

beforeEach(() => {
  act(() => {
    setLanguagePreference('ko', {persist: false});
  });
});

describe('LanguageMenu', () => {
  it('누르면 국기와 함께 지원 언어 목록이 펼쳐진다 (기기 설정 항목 없음)', () => {
    let root!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      root = ReactTestRenderer.create(<LanguageMenu />);
    });

    expect(root.root.findAll(n => n.props.testID === 'language-option-en')).toHaveLength(0);

    act(() => {
      root.root.findByProps({testID: 'language-menu-toggle'}).props.onPress();
    });

    const all = texts(root);
    expect(all).toEqual(
      expect.arrayContaining([
        '🇰🇷', '한국어',
        '🇺🇸', 'English',
        '🇯🇵', '日本語',
        '🇨🇳', '中文',
        '🇫🇷', 'Français',
        '🇩🇪', 'Deutsch',
        '🇪🇸', 'Español',
        '🇧🇷', 'Português',
        '🇷🇺', 'Русский',
      ]),
    );

    // 국기가 이름 바로 앞에 온다
    expect(all[all.indexOf('English') - 1]).toBe('🇺🇸');
    expect(all[all.indexOf('Português') - 1]).toBe('🇧🇷');
    expect(all[all.indexOf('Русский') - 1]).toBe('🇷🇺');

    // '기기 설정 따르기' 는 메뉴에 없다
    expect(root.root.findAll(n => n.props.testID === 'language-option-system')).toHaveLength(0);
    expect(all.some(x => x.includes('기기 설정'))).toBe(false);
  });

  it('언어를 고르면 바로 바뀌고 체크 표시가 옮겨간다', () => {
    let root!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      root = ReactTestRenderer.create(<LanguageMenu />);
    });
    act(() => {
      root.root.findByProps({testID: 'language-menu-toggle'}).props.onPress();
    });

    const option = (id: string) =>
      root.root.findAll(n => n.props.testID === `language-option-${id}` && n.props.onPress)[0];

    expect(option('ko').props.accessibilityState).toEqual({selected: true});

    act(() => {
      option('en').props.onPress();
    });

    expect(getLanguage()).toBe('en');
    expect(getLanguagePreference()).toBe('en');
    expect(option('en').props.accessibilityState).toEqual({selected: true});
    expect(option('ko').props.accessibilityState).toEqual({selected: false});
    // 메뉴 이름도 영어로, 현재 언어 국기도 바뀐다
    expect(texts(root)).toContain('Language');
    expect(
      [].concat(root.root.findByProps({testID: 'language-menu-toggle'})
        .findAllByType(Text)[2].props.children).join(''),
    ).toContain('🇺🇸');
  });

  it('기기 언어를 따르는 중에도 현재 언어에 체크 표시', () => {
    act(() => {
      setLanguagePreference('system', {persist: false});
    });

    let root!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      root = ReactTestRenderer.create(<LanguageMenu />);
    });
    act(() => {
      root.root.findByProps({testID: 'language-menu-toggle'}).props.onPress();
    });

    const selected = root.root
      .findAll(n => n.props.accessibilityState?.selected === true && n.props.onPress)
      .map(n => n.props.testID);

    expect(selected).toEqual([`language-option-${getLanguage()}`]);
  });
});

describe('화면이 언어 변경을 따라간다', () => {
  it('순위 화면 글자가 바로 바뀐다', async () => {
    (fetchLeaderboard as jest.Mock).mockResolvedValue({game_id: 'x', total: 0, items: []});

    let root!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      root = ReactTestRenderer.create(<Rankings />);
    });

    expect(texts(root)).toEqual(expect.arrayContaining(['순위', '전체', '오늘']));

    await act(async () => {
      setLanguagePreference('ja', {persist: false});
    });

    expect(texts(root)).toEqual(
      expect.arrayContaining(['ランキング', '全期間', '今日', 'まだ記録がありません']),
    );

    act(() => root.unmount());
  });
});
