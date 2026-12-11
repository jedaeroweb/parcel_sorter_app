import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';

import App from '../App';
import {bgmSetting, sfxSetting} from '../src/soundSettings';
import {t} from '../src/i18n';

// reanimated 는 이 jest 설정에서 변환되지 않으므로 App 이 쓰는 것만 흉내낸다
jest.mock('react-native-reanimated', () => {
  const {View} = require('react-native');
  return {
    __esModule: true,
    default: {View},
    runOnJS: (fn: (...args: unknown[]) => unknown) => fn,
    useAnimatedStyle: (fn: () => object) => fn(),
    useSharedValue: (value: unknown) => ({value}),
    withSpring: (value: unknown) => value,
    withTiming: (value: unknown) => value,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const {ScrollView, View} = require('react-native');
  const pan: Record<string, () => unknown> = {};
  for (const name of [
    'activeOffsetX',
    'failOffsetY',
    'onBegin',
    'onUpdate',
    'onEnd',
  ]) {
    pan[name] = () => pan;
  }
  return {
    Gesture: {Pan: () => pan},
    GestureDetector: ({children}: {children: React.ReactNode}) => children,
    GestureHandlerRootView: View,
    ScrollView,
  };
});

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));

// 네이티브 오디오는 이 화면에서 쓰지 않는다
jest.mock('../src/bgm', () => ({prepareBgm: jest.fn()}));

// 게임 화면은 띄우지 않고 넘겨받은 시작 라인만 확인한다
const mockGameScreen = jest.fn((_props: {startStage?: number}) => null);

jest.mock('../src/GameScreen', () => ({
  __esModule: true,
  default: (props: {startStage?: number}) => mockGameScreen(props),
}));

function findLineButton(root: ReactTestRenderer.ReactTestInstance, n: number) {
  return root.find(
    node =>
      node.props.accessibilityRole === 'radio' &&
      node.props.accessibilityLabel === `${t('line')} ${n}` &&
      typeof node.props.onPress === 'function',
  );
}

async function pressStart(root: ReactTestRenderer.ReactTestInstance) {
  const label = root
    .findAllByType(Text)
    .find(node => node.props.children === t('startGame'));

  let node = label!.parent;
  while (node && typeof node.props.onPress !== 'function') {
    node = node.parent;
  }

  await act(async () => {
    node!.props.onPress();
  });
}

async function renderApp() {
  let renderer!: ReactTestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });

  return renderer.root;
}

beforeEach(() => {
  mockGameScreen.mockClear();
});

describe('시작 라인 선택', () => {
  it('기본값은 라인 1 이다', async () => {
    const root = await renderApp();

    expect(findLineButton(root, 1).props.accessibilityState).toEqual({
      checked: true,
    });

    await pressStart(root);

    expect(mockGameScreen).toHaveBeenLastCalledWith(
      expect.objectContaining({startStage: 0}),
    );
  });

  it('선택한 라인으로 게임을 시작한다', async () => {
    const root = await renderApp();

    await act(async () => {
      findLineButton(root, 3).props.onPress();
    });

    expect(findLineButton(root, 3).props.accessibilityState).toEqual({
      checked: true,
    });
    expect(findLineButton(root, 1).props.accessibilityState).toEqual({
      checked: false,
    });

    await pressStart(root);

    expect(mockGameScreen).toHaveBeenLastCalledWith(
      expect.objectContaining({startStage: 2}),
    );
  });
});

describe('소리 켜기/끄기', () => {
  it('시작 화면에서 음악과 효과음을 따로 끄고 켠다', async () => {
    const root = await renderApp();

    const press = async (label: string) => {
      let node = root
        .findAllByType(Text)
        .find(text => text.props.children === label)!.parent;

      while (node && typeof node.props.onPress !== 'function') {
        node = node.parent;
      }

      await act(async () => {
        node!.props.onPress();
      });
    };

    await press(t('musicOff'));
    expect([bgmSetting.isEnabled(), sfxSetting.isEnabled()]).toEqual([false, true]);

    await press(t('sfxOff'));
    expect([bgmSetting.isEnabled(), sfxSetting.isEnabled()]).toEqual([false, false]);

    await press(t('musicOn'));
    await press(t('sfxOn'));
    expect([bgmSetting.isEnabled(), sfxSetting.isEnabled()]).toEqual([true, true]);
  });
});
