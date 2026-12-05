/*
 * 웹 src/game/warehouse.ts 포팅 (canvasWidth는 GAME_WIDTH로 고정).
 */

import type {GameState, Item} from './types';

import {
  GROUP_OFFSET,
  ITEM_SIZE,
  MAX_STACK,
  STACK_COLS,
  STACK_ROWS,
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

/*
 * 자동 적재용 슬롯 좌표 (아래 줄부터 채운다).
 * 4열 × 8행 = 32칸으로 MAX_STACK(30)을 모두 담는다.
 */
function getSlot(index: number, size: number) {
  const innerW = WAREHOUSE_W - WAREHOUSE_PADDING * 2 - size;
  const innerH = WAREHOUSE_H - WAREHOUSE_PADDING * 2 - size;

  const stepX = innerW / (STACK_COLS - 1);
  const stepY = innerH / (STACK_ROWS - 1);

  const col = index % STACK_COLS;
  const row = Math.floor(index / STACK_COLS);

  return {
    x: WAREHOUSE_X + WAREHOUSE_PADDING + col * stepX,
    y: WAREHOUSE_Y + WAREHOUSE_PADDING + innerH - row * stepY,
    stepX,
    stepY,
  };
}

/* 다른 상자와 겹치지 않는 첫 번째 빈 슬롯을 찾는다. */
function findFreeSlot(state: GameState, size: number) {
  const slotCount = STACK_COLS * STACK_ROWS;

  for (let i = 0; i < slotCount; i++) {
    const slot = getSlot(i, size);

    const occupied = state.stackedItems.some(
      other =>
        Math.abs(other.x - slot.x) < slot.stepX * 0.6 &&
        Math.abs(other.y - slot.y) < slot.stepY * 0.6,
    );

    if (!occupied) {
      return slot;
    }
  }

  return getSlot(state.stackedItems.length % slotCount, size);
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

/* 스테이지 초기화 등에서 창고 상자를 슬롯에 다시 정렬한다. */
export function restackWarehouse(state: GameState) {
  state.stackedItems.forEach((item, i) => {
    const slot = getSlot(i, item.size || ITEM_SIZE);

    item.x = slot.x;
    item.y = slot.y;
  });
}

export function storeItem(state: GameState, item: Item) {
  const itemsToStore = item.group ? [...item.group.items] : [item];

  for (const groupItem of itemsToStore) {
    if (state.stackedItems.length >= MAX_STACK) {
      break;
    }

    const slot = findFreeSlot(state, groupItem.size);

    state.stackedItems.push({
      color: groupItem.color,
      size: groupItem.size,
      itemNo: groupItem.itemNo,
      revealed: groupItem.revealed,
      revealAttempts: 0,
      broken: groupItem.broken,
      miss: groupItem.miss,
      group: undefined,
      x: slot.x,
      y: slot.y,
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
