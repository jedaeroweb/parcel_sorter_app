import {playCorrectSound, playWrongSound} from '../src/sound';
import {sfxSetting} from '../src/soundSettings';

type Call = {node: string; method: string; args: unknown[]};

const mockCalls: Call[] = [];
const mockSetSystemOptions = jest.fn();

jest.mock('react-native-audio-api', () => {
  const record = (node: string) =>
    new Proxy(
      {},
      {
        get: (_target, method: string) =>
          (...args: unknown[]) => {
            mockCalls.push({node, method, args});
          },
      },
    );

  class MockAudioContext {
    state = 'running';
    currentTime = 10;
    destination = {};
    createOscillator() {
      return {
        type: '',
        frequency: {value: 0},
        connect: jest.fn(),
        start: (...args: unknown[]) =>
          mockCalls.push({node: 'osc', method: 'start', args}),
        stop: (...args: unknown[]) =>
          mockCalls.push({node: 'osc', method: 'stop', args}),
      };
    }
    createGain() {
      return {connect: jest.fn(), gain: record('gain')};
    }
    resume = jest.fn(() => Promise.resolve());
    suspend = jest.fn(() => Promise.resolve());
  }

  return {
    AudioContext: MockAudioContext,
    AudioManager: {
      setSystemOptions: (...args: unknown[]) => mockSetSystemOptions(...args),
    },
  };
});

beforeEach(() => {
  mockCalls.length = 0;
});

describe('효과음 (웹과 같은 합성)', () => {
  it('정답: 880Hz → 1175Hz 두 음을 0.12초 간격으로 0.25초씩', () => {
    playCorrectSound();

    expect(mockCalls.filter(c => c.method === 'start')).toEqual([
      {node: 'osc', method: 'start', args: [10]},
      {node: 'osc', method: 'start', args: [10.12]},
    ]);
    expect(mockCalls.filter(c => c.method === 'stop')).toEqual([
      {node: 'osc', method: 'stop', args: [10.25]},
      {node: 'osc', method: 'stop', args: [10.37]},
    ]);
  });

  it('오답: 0.35초 한 음', () => {
    playWrongSound();

    expect(mockCalls.filter(c => c.node === 'osc')).toEqual([
      {node: 'osc', method: 'start', args: [10]},
      {node: 'osc', method: 'stop', args: [10.35]},
    ]);
  });

  it('효과음을 끄면 소리를 내지 않는다', () => {
    sfxSetting.setEnabled(false);
    playCorrectSound();
    playWrongSound();
    expect(mockCalls).toHaveLength(0);

    sfxSetting.setEnabled(true);
    playWrongSound();
    expect(mockCalls).not.toHaveLength(0);
  });

  it('iOS 는 무음 스위치를 따르고 다른 음악과 섞이는 ambient 세션을 쓴다', () => {
    playWrongSound();

    expect(mockSetSystemOptions).toHaveBeenCalledWith({
      ios: {category: 'ambient', options: ['mixWithOthers']},
    });
  });
});
