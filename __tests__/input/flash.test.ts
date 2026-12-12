import { BELT_END_X } from '../../src/game/constants';
import { checkDrop, updateDropZones } from '../../src/game/dropzone';
import {
  FLASH_DURATION,
  getFlashMaxWidth,
  showFlash,
  updateFlash,
  wrapText,
} from '../../src/game/flash';
import type { GameRuntime } from '../../src/game/game';
import { finishDrag } from '../../src/game/input';
import { createGameState } from '../../src/game/state';

describe('파손/오분류 상자', () => {
  const broken = { broken: true, miss: false, itemNo: '0' };

  it('파손 RT 에서만 정답이고, 다른 RT 에서는 오답이다', () => {
    const state = createGameState();
    state.itemNumbers = ['0', '1'];
    updateDropZones(state, BELT_END_X, key => key, 287);

    for (const zone of state.dropZones) {
      expect(checkDrop(broken, zone)).toBe(zone.itemNo === -1);
    }
  });

  it.each([
    ['파손', true, false, 'brokenHint'],
    ['오분류', false, true, 'missHint'],
    ['파손이면서 오분류인', true, true, 'brokenHint'],
    ['보통', false, false, undefined],
  ])(
    '%s 상자를 다른 RT 에 넣으면 감점되고, 안내는 잘못할 때마다 뜬다',
    (_name, isBroken, miss, hint) => {
      const state = createGameState();
      state.itemNumbers = ['0', '1'];
      updateDropZones(state, BELT_END_X, key => key, 287);
      state.score = 100;

      const runtime = {
        state,
        beltEndX: BELT_END_X,
        t: (key: string) => key,
      } as GameRuntime;

      const zone = state.dropZones[0];

      const drop = () => {
        const item = {
          x: zone.x,
          y: zone.y,
          size: 50,
          color: '#d2a36c',
          itemNo: '9',
          revealed: true,
          revealAttempts: 0,
          broken: isBroken,
          miss,
        };

        state.items.push(item);
        state.draggingItem = item;
        state.draggingSource = state.items;

        return finishDrag(runtime, zone.x, zone.y);
      };

      expect(drop()).toMatchObject({ type: 'zone', zone, correct: false });
      expect([state.score, zone.count, zone.fail]).toEqual([95, 1, 1]);
      expect(state.items).toHaveLength(0);
      expect(state.flash?.text).toBe(hint);

      const first = state.flash;
      drop();
      expect(state.score).toBe(90);
      expect(state.flash?.text).toBe(hint);

      /* 남은 시간을 이어 쓰지 않고 새로 띄운다 */
      if (hint) {
        expect(state.flash).not.toBe(first);
      }
    },
  );
});

describe('플래시 메시지', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function run(state: ReturnType<typeof createGameState>, ms: number) {
    for (let i = 0; i < ms; i += 50) {
      jest.advanceTimersByTime(50);
      updateFlash(state);
    }
  }

  it('정해진 시간 뒤 사라지고, 일시정지 중에는 멈춘다', () => {
    const state = createGameState();

    showFlash(state, '안내');
    run(state, FLASH_DURATION - 50);
    expect(state.flash?.text).toBe('안내');

    state.paused = true;
    run(state, 10000);
    expect(state.flash?.text).toBe('안내');

    state.paused = false;
    run(state, 50);
    expect(state.flash).toBeNull();
  });

  it('once 를 주면 한 번만, 안 주면 매번 보인다', () => {
    const state = createGameState();

    showFlash(state, 'A', { once: 'a', type: 'warning', duration: 1000 });
    expect(state.flash).toMatchObject({ text: 'A', type: 'warning' });
    run(state, 1000);
    expect(state.flash).toBeNull();

    showFlash(state, 'A', { once: 'a' });
    expect(state.flash).toBeNull();

    showFlash(state, 'B');
    showFlash(state, 'C');
    expect(state.flash).toMatchObject({ text: 'C', type: 'info' });
  });

  it('위쪽 RT 를 가리지 않는 너비로 줄을 바꾼다', () => {
    const state = createGameState();
    state.itemNumbers = Array.from({ length: 12 }, (_, i) => String(i));
    updateDropZones(state, BELT_END_X, key => key, 287);

    const top = state.dropZones.filter(z => z.originalY < 100);
    expect(20 + getFlashMaxWidth(state)).toBeLessThan(
      Math.min(...top.map(z => z.x)),
    );

    const measure = (text: string) => text.length * 10;

    expect(wrapText('aaa bbb ccc', 70, measure)).toEqual(['aaa bbb', 'ccc']);
    expect(wrapText('破損した荷物', 40, measure)).toEqual(['破損した', '荷物']);
  });
});
