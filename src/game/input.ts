/*
 * 웹 src/game/input.ts 포팅.
 *
 * DOM 포인터 이벤트 대신 게임 좌표(mx, my)를 받는 순수 함수로 바꿨다.
 * 판정 로직(합치기 → 드롭존 → 창고→벨트 → 창고 안 → 원위치)은 웹과 같고,
 * RN에서 애니메이션을 고를 수 있도록 결과(DropOutcome)를 돌려준다.
 */

import type {DropZone, GameState, Item} from './types';

import {BELT_HEIGHT, BELT_Y, TOUCH_SLOP} from './constants';

import {
  clearGroup,
  getGroupItems,
  mergeItems,
  normalizeGroup,
  tryReveal,
} from './item';

import {addToBelt, clampToWarehouse, isInWarehouse} from './warehouse';

import {
  canReplaceZone,
  checkDrop,
  getReplaceButtonRect,
  isDropZoneHit,
  startReplaceZone,
} from './dropzone';

import {showFlash} from './flash';

import {addScore, getResult, GameRuntime} from './game';

export type Rect = {x: number; y: number; w: number; h: number};

export type PickResult =
  | {type: 'none'}
  | {type: 'hud'}
  | {type: 'rt'; zone: DropZone}
  | {type: 'pick'; item: Item};

export type DropOutcome =
  | {type: 'none'}
  | {type: 'merge'; leader: Item}
  | {type: 'zone'; zone: DropZone; correct: boolean; gameOver: boolean}
  | {type: 'place'; item: Item; x: number; y: number}
  | {type: 'revert'; item: Item; x: number; y: number};

function inRect(mx: number, my: number, r: Rect, slop = 0) {
  return (
    mx >= r.x - slop &&
    mx <= r.x + r.w + slop &&
    my >= r.y - slop &&
    my <= r.y + r.h + slop
  );
}

/*
 * 손가락 아래 상자 찾기.
 * 웹은 정확한 사각형 판정이지만, 터치는 판정을 TOUCH_SLOP 만큼 넓히고
 * 여러 개가 걸리면 손가락에 가장 가까운 상자를 고른다.
 */
function findItemAt(list: Item[], mx: number, my: number) {
  let best: Item | null = null;
  let bestDist = Infinity;

  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i];

    if (!inRect(mx, my, {x: item.x, y: item.y, w: item.size, h: item.size}, TOUCH_SLOP)) {
      continue;
    }

    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;

    /* 정확히 상자 안이면 거리 0 취급 (맨 위 상자 우선) */
    const inside = inRect(mx, my, {
      x: item.x,
      y: item.y,
      w: item.size,
      h: item.size,
    });

    const d = inside ? -1 : (mx - cx) ** 2 + (my - cy) ** 2;

    if (d < bestDist) {
      best = item;
      bestDist = d;

      if (inside) {
        break;
      }
    }
  }

  return best;
}

export function pointerDown(
  runtime: GameRuntime,
  hudRects: Rect[],
  mx: number,
  my: number,
): PickResult {
  const {state} = runtime;

  if (state.paused) {
    return {type: 'none'};
  }

  state.mouseX = mx;
  state.mouseY = my;

  /* HUD 영역은 아이템 드래그 대상으로 취급하지 않는다. */
  if (hudRects.some(r => inRect(mx, my, r, 6))) {
    return {type: 'hud'};
  }

  /* RT 교체 버튼 */
  for (const zone of state.dropZones) {
    if (inRect(mx, my, getReplaceButtonRect(zone), 4)) {
      if (canReplaceZone(zone)) {
        startReplaceZone(zone);

        return {type: 'rt', zone};
      }

      /* 버튼이 없는 상태면 아래쪽 상자 판정으로 넘어간다 */
      break;
    }
  }

  /* 창고 아이템 우선 */
  const stacked = findItemAt(state.stackedItems, mx, my);

  if (stacked) {
    /* 창고 아이템도 누르면 번호를 공개한다. */
    tryReveal(stacked);

    startDrag(state, stacked, state.stackedItems, mx, my);

    return {type: 'pick', item: stacked};
  }

  /* 벨트 아이템 */
  const onBelt = findItemAt(state.items, mx, my);

  if (onBelt) {
    const picked = onBelt.group ? onBelt.group.leader : onBelt;

    /* 첫 터치에서 ??를 실제 번호로 공개한다. */
    tryReveal(picked);

    startDrag(state, picked, state.items, mx, my);

    return {type: 'pick', item: picked};
  }

  return {type: 'none'};
}

function startDrag(
  state: GameState,
  item: Item,
  source: Item[],
  mx: number,
  my: number,
) {
  state.draggingItem = item;
  state.draggingSource = source;

  state.originalX = item.x;
  state.originalY = item.y;

  state.dragOffsetX = mx - item.x;
  state.dragOffsetY = my - item.y;
}

export function pointerMove(state: GameState, mx: number, my: number) {
  state.mouseX = mx;
  state.mouseY = my;

  if (!state.draggingItem) {
    return;
  }

  const item = state.draggingItem;

  const oldX = item.x;
  const oldY = item.y;

  item.x = mx - state.dragOffsetX;
  item.y = my - state.dragOffsetY;

  const dx = item.x - oldX;
  const dy = item.y - oldY;

  if (item.group) {
    for (const groupItem of item.group.items) {
      if (groupItem === item) {
        continue;
      }

      groupItem.x += dx;
      groupItem.y += dy;
    }
  }
}

/* 지금 들고 있는 상자를 놓으면 들어갈 드롭존 (호버 강조용) */
export function getHoverZone(state: GameState) {
  const item = state.draggingItem;

  if (!item) {
    return null;
  }

  for (const zone of state.dropZones) {
    if (zone.replacing || !isDropZoneHit(item, zone)) {
      continue;
    }

    if (checkDrop(item, zone) === null) {
      continue;
    }

    return zone;
  }

  return null;
}

export function finishDrag(
  runtime: GameRuntime,
  mx: number,
  my: number,
): DropOutcome {
  const {state, beltEndX} = runtime;

  const draggingItem = state.draggingItem;

  if (!draggingItem) {
    return {type: 'none'};
  }

  pointerMove(state, mx, my);

  const done = <T extends DropOutcome>(outcome: T): T => {
    state.draggingItem = null;
    state.draggingSource = null;

    return outcome;
  };

  /* 다른 아이템과 합치기 */
  for (const target of [...state.items, ...state.stackedItems]) {
    if (target === draggingItem) {
      continue;
    }

    const overlap =
      draggingItem.x < target.x + target.size &&
      draggingItem.x + draggingItem.size > target.x &&
      draggingItem.y < target.y + target.size &&
      draggingItem.y + draggingItem.size > target.y;

    if (
      overlap &&
      draggingItem.revealed &&
      target.revealed &&
      draggingItem.itemNo === target.itemNo &&
      draggingItem.broken === target.broken
    ) {
      if (mergeItems(draggingItem, target)) {
        /* 창고에서 그룹을 만든 경우 */
        if (
          state.draggingSource === state.stackedItems &&
          draggingItem.group
        ) {
          for (const groupItem of draggingItem.group.items) {
            if (groupItem === draggingItem.group.leader) {
              continue;
            }

            const index = state.stackedItems.indexOf(groupItem);

            if (index >= 0) {
              state.stackedItems.splice(index, 1);
            }
          }
        }

        const leader = draggingItem.group?.leader ?? draggingItem;

        leader.pop = 1;

        return done({type: 'merge', leader});
      }
    }
  }

  const centerX = draggingItem.x + draggingItem.size / 2;
  const centerY = draggingItem.y + draggingItem.size / 2;

  /* 드롭존 */
  for (const zone of state.dropZones) {
    if (zone.replacing || !isDropZoneHit(draggingItem, zone)) {
      continue;
    }

    const result = checkDrop(draggingItem, zone);

    if (result === null) {
      continue;
    }

    if (zone.count >= zone.capacity) {
      break;
    }

    const groupCount = draggingItem.group
      ? draggingItem.group.items.length
      : 1;

    zone.count += groupCount;

    if (result) {
      zone.success++;
      state.dropSuccess++;

      addScore(state, 5);
    } else {
      zone.fail++;
      state.dropFail++;

      addScore(state, -5);

      zone.shake = 1;

      /* 파손이면서 오분류인 상자는 파손 RT 가 정답이다 */
      const hint = draggingItem.broken
        ? 'brokenHint'
        : draggingItem.miss
        ? 'missHint'
        : null;

      if (hint) {
        showFlash(state, runtime.t(hint), {type: 'warning'});
      }
    }

    zone.flash = 1;
    zone.flashGood = !!result;

    const total = zone.success + zone.fail;

    const accuracy = total > 0 ? (zone.success / total) * 100 : 100;

    if (zone.count >= 10 && accuracy < 50) {
      state.finished = true;
      state.paused = true;

      runtime.callbacks.onGameOver(getResult(state));

      return done({type: 'zone', zone, correct: !!result, gameOver: true});
    }

    const itemsToRemove = getGroupItems(draggingItem);

    for (const item of itemsToRemove) {
      const index = state.draggingSource?.indexOf(item) ?? -1;

      if (index >= 0) {
        state.draggingSource!.splice(index, 1);
      }
    }

    clearGroup(draggingItem);

    return done({type: 'zone', zone, correct: !!result, gameOver: false});
  }

  /* 창고 → 벨트 */
  if (
    state.draggingSource === state.stackedItems &&
    centerX >= 0 &&
    centerX <= beltEndX &&
    centerY >= BELT_Y &&
    centerY <= BELT_Y + BELT_HEIGHT
  ) {
    const index = state.stackedItems.indexOf(draggingItem);

    if (index >= 0) {
      state.stackedItems.splice(index, 1);
    }

    addToBelt(state, draggingItem, centerX);

    return done({
      type: 'place',
      item: draggingItem,
      x: draggingItem.x,
      y: draggingItem.y,
    });
  }

  /* 창고 안에서는 원하는 위치 어디든 내려놓을 수 있다. */
  if (
    state.draggingSource === state.stackedItems &&
    isInWarehouse(centerX, centerY)
  ) {
    clampToWarehouse(draggingItem);

    /* 방금 놓은 상자가 맨 위에 보이도록 순서를 뒤로 보낸다. */
    const index = state.stackedItems.indexOf(draggingItem);

    if (index >= 0) {
      state.stackedItems.splice(index, 1);
      state.stackedItems.push(draggingItem);
    }

    return done({
      type: 'place',
      item: draggingItem,
      x: draggingItem.x,
      y: draggingItem.y,
    });
  }

  /* 실패 → 원래 위치 */
  draggingItem.x = state.originalX;
  draggingItem.y = state.originalY;

  if (draggingItem.group) {
    normalizeGroup(draggingItem.group);
  }

  return done({
    type: 'revert',
    item: draggingItem,
    x: state.originalX,
    y: state.originalY,
  });
}
