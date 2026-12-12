import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  BGM_TEMPOS,
  prepareBgm,
  rewindBgm,
  setBgmUrgency,
  startBgm,
  stopBgm,
} from '../src/bgm';
import {
  bgmSetting,
  loadSoundSettings,
  sfxSetting,
} from '../src/soundSettings';

/* 평소 빠르기(132 BPM) 한 박자 */
const BEAT = 60 / 132;

type MockSource = {
  buffer: {duration: number} | null;
  loop: boolean;
  loopEnd: number;
  start: jest.Mock;
  stop: jest.Mock;
};

const mockSources: MockSource[] = [];
const mockClock = {now: 10};
const mockRender = jest.fn();
const mockCopy = jest.fn();

jest.mock('react-native-audio-api', () => {
  const param = () => ({
    value: 0,
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    exponentialRampToValueAtTime: jest.fn(),
    setTargetAtTime: jest.fn(),
  });

  const node = () => ({
    frequency: param(),
    gain: param(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    setPeriodicWave: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
  });

  class MockContext {
    state = 'running';
    sampleRate = 100;
    destination = {};
    get currentTime() {
      return mockClock.now;
    }
    createOscillator = node;
    createGain = node;
    createBiquadFilter = node;
    createBufferSource = node as () => unknown;
    createPeriodicWave = jest.fn();
    createBuffer = () => ({getChannelData: () => new Float32Array(20)});
  }

  return {
    AudioContext: class extends MockContext {
      createBufferSource = () => {
        const source = {...node(), buffer: null, loop: false, loopEnd: 0};
        mockSources.push(source);
        return source;
      };
    },
    OfflineAudioContext: class extends MockContext {
      duration: number;
      constructor(_channels: number, length: number, rate: number) {
        super();
        this.duration = length / rate;
      }
      startRendering = async () => {
        mockRender();
        return {
          duration: this.duration,
          getChannelData: () => new Float32Array(10).fill(0.1),
        };
      };
    },
    AudioBuffer: class {
      duration: number;
      constructor(options: {length: number; sampleRate: number}) {
        this.duration = options.length / options.sampleRate;
      }
      copyToChannel = mockCopy;
    },
    AudioManager: {setSystemOptions: jest.fn()},
  };
});

beforeAll(async () => {
  await prepareBgm();
});

beforeEach(() => {
  mockSources.length = 0;
  mockClock.now = 10;
  rewindBgm();
});

afterEach(() => {
  stopBgm();
});

describe('배경 음악', () => {
  it('빠르기별로 한 곡씩, 같은 소리는 한 번만 렌더링해서 만든다', async () => {
    const renders = mockRender.mock.calls.length;

    expect(renders / BGM_TEMPOS.length).toBeLessThan(80);

    /* 평소 빠르기 곡의 모든 마디에 소리가 놓인다 (24kHz, 한 마디 4박) */
    const starts = mockCopy.mock.calls.map(call => call[2] as number);
    const bar = BEAT * 4 * 24000;

    for (let i = 0; i < 16; i++) {
      expect(starts.some(v => v >= i * bar && v < (i + 1) * bar)).toBe(true);
    }

    await prepareBgm();
    expect(mockRender).toHaveBeenCalledTimes(renders);
  });

  it('처음부터 곡 전체를 반복 재생하고, 두 번 켜도 한 번만 튼다', () => {
    startBgm();
    startBgm();

    expect(mockSources).toHaveLength(1);

    const [source] = mockSources;
    expect(source.loop).toBe(true);
    expect(source.loopEnd).toBe(source.buffer!.duration);
    expect(source.buffer!.duration).toBeCloseTo(64 * BEAT, 3);
    expect(source.start).toHaveBeenCalledWith(10.05, 0);
  });

  it('멈췄다 켜면 멈춘 박자부터 이어지고, 처음으로 되돌릴 수 있다', () => {
    startBgm();
    mockClock.now = 10.05 + 10.5 * BEAT;
    stopBgm();
    expect(mockSources[0].stop).toHaveBeenCalled();

    startBgm();
    expect(mockSources[1].start.mock.calls[0][1]).toBeCloseTo(10 * BEAT);

    stopBgm();
    rewindBgm();
    startBgm();
    expect(mockSources[2].start.mock.calls[0][1]).toBe(0);
  });

  it('위급 단계가 바뀌면 다음 박자에서 같은 자리의 빠른 곡으로 갈아탄다', () => {
    startBgm();

    /* 한 바퀴(64박자)를 돌고 3.5박자 지난 때 */
    mockClock.now = 10.05 + 67.5 * BEAT;
    setBgmUrgency(2);
    setBgmUrgency(2);

    expect(mockSources).toHaveLength(2);

    const [slow, fast] = mockSources;
    const when = 10.05 + 68 * BEAT;
    const fastBeat = BEAT / BGM_TEMPOS[2];

    expect(slow.stop.mock.calls[0][0]).toBeCloseTo(when);
    expect(fast.start.mock.calls[0][0]).toBeCloseTo(when);
    expect(fast.start.mock.calls[0][1]).toBeCloseTo(4 * fastBeat);
    expect(fast.buffer!.duration).toBeCloseTo(64 * fastBeat, 3);

    /* 갈아타기 전에 되돌아가면 빠른 곡은 울리지 않는다 */
    setBgmUrgency(0);
    expect(fast.stop.mock.calls[0][0]).toBeCloseTo(when);
    expect(mockSources[2].start.mock.calls[0][0]).toBeCloseTo(when);
    expect(mockSources[2].start.mock.calls[0][1]).toBeCloseTo(4 * BEAT);
  });
});

describe('소리 설정', () => {
  it('음악과 효과음을 따로 저장하고 다시 불러온다', async () => {
    sfxSetting.setEnabled(false);
    expect(bgmSetting.isEnabled()).toBe(true);
    expect(await AsyncStorage.getItem('sfx')).toBe('off');

    await AsyncStorage.setItem('bgm', 'off');
    await AsyncStorage.setItem('sfx', 'on');
    await loadSoundSettings();

    expect(bgmSetting.isEnabled()).toBe(false);
    expect(sfxSetting.isEnabled()).toBe(true);

    bgmSetting.setEnabled(true);
  });
});
