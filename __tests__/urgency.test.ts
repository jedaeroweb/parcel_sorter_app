import {MAX_STACK} from '../src/game/constants';
import {getUrgency} from '../src/game/game';
import {createGameState} from '../src/game/state';
import type {Item} from '../src/game/types';

describe('위급 단계', () => {
  /* 벨트 끝(904)부터 35px 간격으로 n개 밀린 상태 */
  function jammed(n: number, floor = MAX_STACK) {
    const state = createGameState();
    const item = {size: 50, broken: false} as Item;

    state.items = Array.from({length: n}, (_, i) => ({
      ...item,
      x: 904 - i * 35,
    }));
    state.stackedItems = Array.from({length: floor}, () => ({...item}));

    return state;
  }

  it('평소 0, 바닥이 가득 차면 1, 벨트가 1/3 이상 밀리면 2', () => {
    expect(getUrgency(jammed(0, MAX_STACK - 1), 940)).toBe(0);
    expect(getUrgency(jammed(0), 940)).toBe(1);
    /* 904 / 3 = 301px → 9칸(315px) 밀리면 1/3 을 넘는다 */
    expect(getUrgency(jammed(9), 940)).toBe(1);
    expect(getUrgency(jammed(10), 940)).toBe(2);
  });

  it('멀리서 오는 중이거나 손에 든 상자는 정체로 세지 않는다', () => {
    const state = jammed(10);
    state.items[3].x = 100;
    expect(getUrgency(state, 940)).toBe(1);

    const held = jammed(10);
    held.draggingItem = held.items[9];
    expect(getUrgency(held, 940)).toBe(1);
  });
});
