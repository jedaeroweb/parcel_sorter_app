import {BELT_END_X} from '../../src/game/constants';
import {updateDropZones} from '../../src/game/dropzone';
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
          expect(specialLeft - rightEnd).toBe(20);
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
