/*
 * 웹 src/game/warehouse.ts 포팅 (canvasWidth는 GAME_WIDTH로 고정).
 */

import type {GameState, Item} from './types';

import {
  GROUP_OFFSET,
  MAX_STACK,
  WAREHOUSE_H,
  WAREHOUSE_PADDING,
  WAREHOUSE_W,
  WAREHOUSE_X,
  WAREHOUSE_Y,
} from './constants';

import {normalizeGroup} from './item';

export function isInWarehouse(x: number, y: number) {
  return (
    x >= WAREHOUSE_X &&
    x <= WAREHOUSE_X + WAREHOUSE_W &&
    y >= WAREHOUSE_Y &&
    y <= WAREHOUSE_Y + WAREHOUSE_H
  );
}

/* 떨어진 상자가 놓일 자리. 바닥 안에서 아무 데나 고르며, 겹쳐 쌓일 수 있다. */
function getRandomSpot(size: number) {
  const innerW = WAREHOUSE_W - WAREHOUSE_PADDING * 2 - size;
  const innerH = WAREHOUSE_H - WAREHOUSE_PADDING * 2 - size;

  return {
    x: WAREHOUSE_X + WAREHOUSE_PADDING + Math.random() * innerW,
    y: WAREHOUSE_Y + WAREHOUSE_PADDING + Math.random() * innerH,
  };
}

/* 상자(묶음 포함)가 창고 안에 완전히 들어오도록 위치를 보정한다. */
export function clampToWarehouse(item: Item) {
  const back = ((item.group?.items.length ?? 1) - 1) * GROUP_OFFSET;

  const minX = WAREHOUSE_X + WAREHOUSE_PADDING + back;
  const maxX = WAREHOUSE_X + WAREHOUSE_W - WAREHOUSE_PADDING - item.size;

  const minY = WAREHOUSE_Y + WAREHOUSE_PADDING + back;
  const maxY = WAREHOUSE_Y + WAREHOUSE_H - WAREHOUSE_PADDING - item.size;

  item.x = Math.min(Math.max(item.x, minX), maxX);
  item.y = Math.min(Math.max(item.y, minY), maxY);

  if (item.group) {
    normalizeGroup(item.group);
  }
}

export function storeItem(state: GameState, item: Item) {
  const itemsToStore = item.group ? [...item.group.items] : [item];

  for (const groupItem of itemsToStore) {
    if (state.stackedItems.length >= MAX_STACK) {
      break;
    }

    const spot = getRandomSpot(groupItem.size);

    state.stackedItems.push({
      color: groupItem.color,
      size: groupItem.size,
      itemNo: groupItem.itemNo,
      revealed: groupItem.revealed,
      revealAttempts: 0,
      broken: groupItem.broken,
      miss: groupItem.miss,
      group: undefined,
      x: spot.x,
      y: spot.y,
      pop: 1,
    });

    groupItem.group = undefined;
  }

  for (const groupItem of itemsToStore) {
    const index = state.items.indexOf(groupItem);

    if (index >= 0) {
      state.items.splice(index, 1);
    }
  }
}

export function addToBelt(state: GameState, item: Item, x: number) {
  item.x = x - item.size / 2;
  item.y = 150;

  const oldIndex = state.items.indexOf(item);

  if (oldIndex >= 0) {
    state.items.splice(oldIndex, 1);
  }

  state.items.push(item);

  state.items.sort((a, b) => a.x - b.x);
}
