/*
 * 웹 src/game/game.ts 포팅.
 *
 * 웹은 requestAnimationFrame 한 번에 "한 프레임만큼" 움직인다.
 * 120Hz 폰에서는 두 배로 빨라지므로 k = dt / 16.67ms 를 곱해서
 * 어느 기기에서나 웹 60fps와 같은 속도가 되도록 했다.
 */

import type {GameResult, GameState, Item} from './types';

import {MAX_STACK} from './constants';

import {STAGES} from './stages';

import {updateItemNumbers} from './item';

import {storeItem} from './warehouse';

import {updateFlash} from './flash';

import {updateDropZones, updateReplacingZones} from './dropzone';

/* 상자가 벨트 끝에서 멈추는 자리와, 밀렸을 때 상자 사이 간격 */
const WAIT_LINE_OFFSET = 36;
const ITEM_GAP = 35;

/* 벨트가 이만큼 밀리면 정체로 본다 */
const JAM_RATIO = 1 / 3;

export type GameCallbacks = {
  onGameOver: (result: GameResult) => void;
  onGameClear: (result: GameResult) => void;
  onStageClear: (message: string) => void;
  onPauseChange: (paused: boolean) => void;
};

export type GameRuntime = {
  state: GameState;
  width: number;
  height: number;
  beltEndX: number;
  itemSize: number;
  callbacks: GameCallbacks;
  t: (key: string) => string;
  /* 왼쪽 HUD 가 차지하는 오른쪽 끝 x (RT 배치 시 피해 감) */
  measureHudRight?: () => number;
};

export function getAccuracy(state: GameState) {
  const total = state.dropSuccess + state.dropFail;

  if (total === 0) {
    return 100;
  }

  return Number(((state.dropSuccess / total) * 100).toFixed(1));
}

export function getTotalPlayTime(state: GameState) {
  return (
    // 시작한 라인부터 실제로 플레이한 라인만
    STAGES.slice(state.startStage, state.currentStage + 1).reduce(
      (sum, stage) => sum + stage.time,
      0,
    ) - state.remainTime
  );
}

export function getResult(state: GameState): GameResult {
  return {
    score: state.score,
    stage: state.currentStage + 1,
    accuracy: getAccuracy(state),
    playTime: getTotalPlayTime(state),
    correct: state.dropSuccess,
    wrong: state.dropFail,
  };
}

export function changeStage(runtime: GameRuntime, stageIndex: number) {
  const {state, beltEndX, t} = runtime;

  const stage = STAGES[stageIndex];

  state.finished = false;

  state.currentStage = stageIndex;

  state.remainTime = stage.time;

  state.lastTick = Date.now();

  state.items.length = 0;

  state.draggingItem = null;
  state.draggingSource = null;
  state.settlingItem = null;

  updateItemNumbers(state);

  updateDropZones(state, beltEndX, t, runtime.measureHudRight?.() ?? 0);

  state.stackedItems.length = 0;
}

/* 손에 들고 있거나 제자리로 돌아가는 중인 상자(묶음 포함)인가 */
function isHeld(item: Item, target: Item | null) {
  return (
    !!target &&
    (item === target || (!!item.group && item.group === target.group))
  );
}

/*
 * 벨트 끝에서부터 간격 없이 밀려 있는 줄이 벨트에서 차지하는 비율 (0~1).
 * 바닥에 자리가 나서 줄이 조금씩 움직이는 동안에도 정체로 본다.
 */
export function getBeltJam(
  state: GameState,
  beltEndX: number,
) {
  const waitLineX = beltEndX - WAIT_LINE_OFFSET;

  const xs = state.items
    .filter(
      item =>
        !isHeld(item, state.draggingItem) && !isHeld(item, state.settlingItem),
    )
    .map(item => item.x)
    .sort((a, b) => b - a);

  let tail = waitLineX;

  for (const x of xs) {
    /* 이동 오차 1px 까지는 붙어 있는 것으로 본다 */
    if (x < tail - ITEM_GAP - 1) {
      break;
    }

    tail = Math.min(tail, x);
  }

  return (waitLineX - tail) / waitLineX;
}

/* 위급 단계: 0 평소, 1 바닥이 가득 참, 2 벨트가 1/3 이상 정체 */
export function getUrgency(
  state: GameState,
  beltEndX: number,
): 0 | 1 | 2 {
  if (getBeltJam(state, beltEndX) >= JAM_RATIO) {
    return 2;
  }

  return state.stackedItems.length >= MAX_STACK ? 1 : 0;
}

export function updateItems(runtime: GameRuntime, k: number) {
  const {state, beltEndX} = runtime;

  const beltSpeed = STAGES[state.currentStage].beltSpeed * k;

  const waitLineX = beltEndX - WAIT_LINE_OFFSET;

  let blockedAtEntrance = false;

  const movingItems = state.items.filter(
    item =>
      !isHeld(item, state.draggingItem) && !isHeld(item, state.settlingItem),
  );

  movingItems.sort((a, b) => b.x - a.x);

  for (let i = 0; i < movingItems.length; i++) {
    const item = movingItems[i];

    if (item.x >= waitLineX && state.stackedItems.length < MAX_STACK) {
      storeItem(state, item);

      state.score = Math.max(0, state.score - 1);

      state.scoreEffects.push({
        text: '-1',
        x: state.scoreEffectX,
        y: 30,
        life: 30,
        maxLife: 30,
      });

      continue;
    }

    let targetX: number;

    if (i === 0) {
      targetX = waitLineX;
    } else {
      targetX = movingItems[i - 1].x - ITEM_GAP;
    }

    const oldX = item.x;

    const nextX = item.x + beltSpeed;

    if (nextX < targetX) {
      item.x = nextX;
    } else {
      item.x = targetX;
    }

    if (
      state.stackedItems.length >= MAX_STACK &&
      i === movingItems.length - 1
    ) {
      if (item.x === oldX) {
        blockedAtEntrance = true;
      }
    }
  }

  if (state.stackedItems.length >= MAX_STACK && blockedAtEntrance) {
    gameOver(runtime);
  }
}

export function updateTime(runtime: GameRuntime) {
  const {state} = runtime;

  if (state.paused) {
    return;
  }

  const now = Date.now();

  if (now - state.lastTick >= 1000) {
    state.remainTime--;
    state.lastTick += 1000;
  }

  state.remainTime = Math.max(0, state.remainTime);
}

export function updateScore(state: GameState, k: number) {
  state.scoreBounce *= Math.pow(0.85, k);

  if (state.scoreBounce < 0.1) {
    state.scoreBounce = 0;
  }
}

/* 웹 drawScoreEffects 안에 있던 이동/수명 감소를 update로 옮겼다. */
function updateEffects(state: GameState, k: number) {
  for (let i = state.scoreEffects.length - 1; i >= 0; i--) {
    const effect = state.scoreEffects[i];

    effect.y -= 1.5 * k;
    effect.life -= k;

    if (effect.life <= 0) {
      state.scoreEffects.splice(i, 1);
    }
  }

  const decay = (list: {pop?: number}[]) => {
    for (const item of list) {
      if (item.pop) {
        item.pop = Math.max(0, item.pop - 0.06 * k);
      }
    }
  };

  decay(state.items);
  decay(state.stackedItems);
}

export function updateGame(runtime: GameRuntime, k: number) {
  const {state} = runtime;

  updateTime(runtime);

  if (!state.paused) {
    state.beltOffset =
      (state.beltOffset + STAGES[state.currentStage].beltSpeed * 2 * k) % 40;

    updateItems(runtime, k);

    updateEffects(state, k);
  }

  updateScore(state, k);

  updateFlash(state);

  updateReplacingZones(state, state.paused ? 0 : k);

  if (state.remainTime <= 0) {
    handleTimeOver(runtime);
  }
}

export function gameOver(runtime: GameRuntime) {
  const {state, callbacks} = runtime;

  if (state.finished) {
    return;
  }

  state.finished = true;
  state.paused = true;

  callbacks.onGameOver(getResult(state));
}

function handleTimeOver(runtime: GameRuntime) {
  const {state, callbacks, t} = runtime;

  if (state.finished) {
    return;
  }

  if (state.currentStage + 1 < STAGES.length) {
    if (state.paused) {
      return;
    }

    state.paused = true;

    callbacks.onStageClear(t(STAGES[state.currentStage].clearText));

    return;
  }

  state.finished = true;
  state.paused = true;

  callbacks.onGameClear(getResult(state));
}

export function addScore(state: GameState, amount: number) {
  state.score = Math.max(0, state.score + amount);

  state.scoreBounce = 8;

  state.scoreEffects.push({
    text: amount >= 0 ? `+${amount}` : String(amount),
    x: state.scoreEffectX,
    y: 30,
    life: 40,
    maxLife: 40,
  });
}

