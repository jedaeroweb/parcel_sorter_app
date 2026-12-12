import {
  BELT_END_X,
  BELT_HEIGHT,
  BELT_Y,
  GAME_HEIGHT,
  RT_CHANGE_THRESHOLD,
} from '../../src/game/constants';
import {
  getReplaceButtonRect,
  REPLACE_FRAMES,
  startReplaceZone,
  updateDropZones,
  updateReplacingZones,
} from '../../src/game/dropzone';
import type {GameRuntime} from '../../src/game/game';
import {pointerDown} from '../../src/game/input';
import {STAGES} from '../../src/game/stages';
import {createGameState} from '../../src/game/state';

function layout(itemCount: number, hudRight: number) {
  const state = createGameState();
  state.itemNumbers = Array.from({length: itemCount}, (_, i) => String(i));

  updateDropZones(state, BELT_END_X, key => key, hudRight);

  const rts = state.dropZones.filter(z => z.itemNo !== -1 && z.itemNo !== -2);
  const special = state.dropZones.filter(z => z.itemNo === -1 || z.itemNo === -2);

  return {
    top: rts.filter(z => z.y < 100),
    bottom: rts.filter(z => z.y >= 100),
    special,
  };
}

describe('RT 배치', () => {
  it.each(STAGES.map((stage, i) => [i + 1, stage.itemCount]))(
    '라인 %i: RT 는 오분류/파손 바로 왼쪽에 붙고, 위쪽 줄은 HUD 를 가리지 않는다',
    (_line, itemCount) => {
      for (const hudRight of [270, 390]) {
        const {top, bottom, special} = layout(itemCount, hudRight);

        expect(top.length + bottom.length).toBe(itemCount);

        const specialLeft = Math.min(...special.map(z => z.x));

        for (const row of [top, bottom]) {
          const rightEnd = Math.max(...row.map(z => z.x + z.w));
          expect(specialLeft - rightEnd).toBe(60);
        }

        /* 오분류/파손은 숫자 RT 와 크기, 줄 높이가 같다 */
        const [broken, miss] = special;

        for (const [zone, row] of [[miss, top], [broken, bottom]] as const) {
          for (const rt of row) {
            expect([zone.y, zone.w, zone.h]).toEqual([rt.y, rt.w, rt.h]);
          }
        }

        for (const zone of top) {
          expect(zone.x).toBeGreaterThanOrEqual(hudRight + 20);
        }

        for (const zone of bottom) {
          expect(zone.x).toBeGreaterThanOrEqual(0);
        }
      }
    },
  );
});

describe('RT 교체', () => {
  it.each([
    ['일반', '0'],
    ['파손', -1],
    ['오분류', -2],
  ])('%s RT 는 차면 버튼을 눌러 교체할 수 있다', (_name, itemNo) => {
    const state = createGameState();
    state.itemNumbers = ['0', '1'];
    state.paused = false;
    updateDropZones(state, BELT_END_X, key => key, 270);

    const zone = state.dropZones.find(z => z.itemNo === itemNo)!;
    const button = getReplaceButtonRect(zone);

    /* 버튼이 화면 안에 있고 벨트와 겹치지 않는다 */
    expect(button.y + button.h).toBeLessThanOrEqual(GAME_HEIGHT);
    expect(
      button.y + button.h <= BELT_Y || button.y >= BELT_Y + BELT_HEIGHT,
    ).toBe(true);

    const press = () =>
      pointerDown(
        {state} as GameRuntime,
        [],
        button.x + button.w / 2,
        button.y + button.h / 2,
      );

    zone.count = RT_CHANGE_THRESHOLD - 1;
    expect(press().type).toBe('none');

    zone.count = RT_CHANGE_THRESHOLD;
    expect(press()).toEqual({type: 'rt', zone});

    const originalY = zone.y;

    for (let i = 0; i < 300; i++) {
      updateReplacingZones(state, 1);
    }

    expect(zone.count).toBe(0);
    expect(zone.replacing).toBe(false);
    expect(zone.y).toBe(originalY);
    expect(state.score).toBe(RT_CHANGE_THRESHOLD);
  });

  it.each([
    [17, 17],
    [18, 18],
    [19, 19],
    [20, 20],
    [22, 20],
  ])('%i개 채운 RT 는 교체가 끝난 뒤 %i점을 준다', (count, reward) => {
    const state = createGameState();
    state.itemNumbers = ['0'];
    updateDropZones(state, BELT_END_X, key => key, 270);

    const zone = state.dropZones[0];
    zone.count = count;
    startReplaceZone(zone);

    while (zone.replacing) {
      expect(state.score).toBe(0);
      updateReplacingZones(state, 1);
    }

    expect(state.score).toBe(reward);
    expect(state.scoreEffects.map(e => e.text)).toEqual([`+${reward}`]);
  });

  it('교체는 126프레임 걸리고, 화면 밖에서 빈 RT 로 바뀐다', () => {
    const state = createGameState();
    state.itemNumbers = ['0', '1'];
    updateDropZones(state, BELT_END_X, key => key, 270);

    for (const zone of state.dropZones) {
      zone.count = RT_CHANGE_THRESHOLD;
      startReplaceZone(zone);
    }

    let frames = 0;

    while (state.dropZones.some(z => z.replacing)) {
      const counts = state.dropZones.map(z => z.count);
      updateReplacingZones(state, 1);
      frames++;

      state.dropZones.forEach((zone, i) => {
        if (zone.count !== counts[i]) {
          expect(zone.y + zone.h < 0 || zone.y > GAME_HEIGHT).toBe(true);
        }
      });

      expect(frames).toBeLessThan(200);
    }

    /* 부동소수 누적 오차로 한 프레임 차이날 수 있다 */
    expect(Math.abs(frames - REPLACE_FRAMES)).toBeLessThanOrEqual(1);
    expect(state.dropZones.every(z => z.count === 0 && z.y === z.originalY)).toBe(true);
    expect(state.score).toBe(RT_CHANGE_THRESHOLD * state.dropZones.length);
  });
});
