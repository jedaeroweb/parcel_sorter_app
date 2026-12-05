/*
 * 웹(parcel_sorter_web/src/game/constants.ts)과 같은 값.
 * 웹 캔버스(1160 × 400)를 그대로 논리 해상도로 쓴다.
 */

export const GAME_WIDTH = 1160;
export const GAME_HEIGHT = 400;

export const WAREHOUSE_W = 180;
export const WAREHOUSE_H = 310;
export const WAREHOUSE_MARGIN = 20;
export const WAREHOUSE_Y = 60;
export const WAREHOUSE_PADDING = 6;

export const WAREHOUSE_X =
  GAME_WIDTH - WAREHOUSE_W - WAREHOUSE_MARGIN;

export const BELT_END_X = WAREHOUSE_X - 20;

export const DROP_ZONE_START_X = 250;
export const DROP_ZONE_END_MARGIN = 40;

export const BELT_Y = 130;
export const BELT_HEIGHT = 100;

export const ITEM_SIZE = 50;

export const ITEM_COLORS = [
  '#ff6b6b',
  '#4ecdc4',
  '#ffe66d',
  '#95e1d3',
  '#a29bfe',
];

export const MAX_STACK = 30;

export const RT_CAPACITY = 20;
export const RT_CHANGE_THRESHOLD = Math.round(RT_CAPACITY * 0.9);

export const STACK_COLS = 4;
export const STACK_ROWS = Math.ceil(MAX_STACK / STACK_COLS);

export const STACK_SPACING = 40;

export const MAX_GROUP_SIZE = 3;

export const NO_SPAWN_RATE = 0.2;
export const MULTI_SPAWN_RATE = 0.1;

/* 묶음 상자는 뒤쪽 상자가 좌상단으로 6px씩 밀려 그려진다. */
export const GROUP_OFFSET = 6;

/* 손가락은 마우스보다 굵으므로 상자 판정을 이만큼 넓힌다 (논리 px). */
export const TOUCH_SLOP = 10;

/* 웹은 60fps 기준 프레임 단위로 움직인다. RN에서는 dt를 이 값으로 나눠 맞춘다. */
export const FRAME_MS = 1000 / 60;
