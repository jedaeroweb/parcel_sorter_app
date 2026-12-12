/*
 * 웹 src/initGame.ts 의 역할 (상태 + 루프 + 스폰 + 일시정지)을 하는 클래스.
 *
 * 게임 판정은 웹에서 옮긴 순수 함수들(game / item / input / dropzone / warehouse)이 하고,
 * 이 클래스는 RN 화면(GameScreen)과 그 함수들을 이어 준다.
 */

import {Skia} from '@shopify/react-native-skia';

import type {SkCanvas, SkPicture} from '@shopify/react-native-skia';

import {
  BELT_END_X,
  FRAME_MS,
  GAME_HEIGHT,
  GAME_WIDTH,
  ITEM_SIZE,
  MULTI_SPAWN_RATE,
  NO_SPAWN_RATE,
} from './constants';

import {STAGES} from './stages';

import {createGameState} from './state';

import {changeStage, GameCallbacks, GameRuntime, updateGame} from './game';

import {spawnItem} from './item';

import {
  DropOutcome,
  finishDrag,
  getHoverZone,
  PickResult,
  pointerDown,
  pointerMove,
  Rect,
} from './input';

import {
  drawBackground,
  drawConveyor,
  drawDropZones,
  drawHud,
  drawItem,
  drawItemList,
  drawScoreEffects,
  drawFlash,
  drawWarehouse,
  GameTheme,
  measureText,
  THEME_COLORS,
} from './render';

import {t} from '../i18n';

import type {Item} from './types';


/*
 * 왼쪽 HUD(drawHud)가 차지하는 최대 오른쪽 끝 x.
 * 가장 긴 경우(마지막 라인, 큰 점수, 점수 바운스)를 같은 글꼴로 잰다.
 * 라인이 바뀔 때마다 재므로 언어를 바꿔도 맞춰진다.
 */
function measureHudRight() {
  const prefixWidth = measureText(
    `${t('line')} ${STAGES.length} / ${t('performance')}: `,
    24,
  );

  // 점수 바운스(최대 약 1.36배) 여유 포함
  const scoreWidth = measureText('999999', 26, true) * 1.36;

  // 퇴근까지 + 시간 + 일시정지 버튼 (drawHud 와 같은 배치)
  const timeWidth =
    measureText(t('untilLeaving'), 24) + measureText('0:00', 24) + 5;

  return 20 + Math.max(prefixWidth + scoreWidth, timeWidth + 14 + 36);
}

export class GameEngine {
  state = createGameState();

  runtime: GameRuntime;

  /* 마지막으로 그린 HUD의 터치 영역 (시간 + 일시정지 버튼) */
  hudRects: Rect[] = [];

  /* 일시정지 중에는 흐르지 않는 게임 시간 (스폰 타이밍용) */
  private gameTime = 0;
  private nextSpawnAt = 0;
  private pendingSpawns: number[] = [];

  private lastFrame = 0;

  /* startStage: 시작 라인 (0-based, 범위 밖이면 보정) */
  constructor(callbacks: GameCallbacks, startStage = 0) {
    this.runtime = {
      state: this.state,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      beltEndX: BELT_END_X,
      itemSize: ITEM_SIZE,
      callbacks,
      t,
      measureHudRight,
    };

    const initialStage = Math.min(
      Math.max(0, Math.floor(startStage) || 0),
      STAGES.length - 1,
    );

    this.state.startStage = initialStage;

    changeStage(this.runtime, initialStage);
  }

  get paused() {
    return this.state.paused;
  }

  get finished() {
    return this.state.finished;
  }

  // ==========================================================
  // Loop
  // ==========================================================

  /*
   * 웹 initGame.spawnItem 과 같은 확률:
   * 20% 안 나옴, 10% 2~5개 연속(80ms 간격), 나머지 1개.
   * setTimeout 대신 게임 시간으로 계산해서 일시정지와 정확히 맞물린다.
   */
  private updateSpawn() {
    const state = this.state;

    if (this.gameTime >= this.nextSpawnAt) {
      const stage = STAGES[state.currentStage];

      const r = Math.random();

      let count: number;

      if (r < NO_SPAWN_RATE) {
        count = 0;
      } else if (r < NO_SPAWN_RATE + MULTI_SPAWN_RATE) {
        count = Math.floor(Math.random() * 4) + 2;
      } else {
        count = 1;
      }

      for (let i = 0; i < count; i++) {
        this.pendingSpawns.push(this.gameTime + i * 80);
      }

      this.nextSpawnAt =
        this.gameTime +
        stage.spawnMinDelay +
        Math.random() * stage.spawnRandomDelay;
    }

    while (
      this.pendingSpawns.length > 0 &&
      this.pendingSpawns[0] <= this.gameTime
    ) {
      this.pendingSpawns.shift();

      spawnItem(state, STAGES[state.currentStage], ITEM_SIZE);
    }
  }

  update(now: number) {
    if (this.lastFrame === 0) {
      this.lastFrame = now;
    }

    const dt = Math.max(0, Math.min(50, now - this.lastFrame));

    this.lastFrame = now;

    const k = dt / FRAME_MS;

    if (!this.state.paused) {
      this.gameTime += dt;

      this.updateSpawn();
    }

    updateGame(this.runtime, k);
  }

  // ==========================================================
  // Controls
  // ==========================================================

  pause() {
    if (this.state.paused) {
      return;
    }

    this.cancelDrag();

    this.state.paused = true;

    this.runtime.callbacks.onPauseChange(true);
  }

  resume() {
    if (this.state.finished) {
      return;
    }

    this.state.paused = false;
    this.state.lastTick = Date.now();

    this.runtime.callbacks.onPauseChange(false);
  }

  nextStage() {
    this.state.paused = false;

    this.pendingSpawns = [];

    changeStage(this.runtime, this.state.currentStage + 1);
  }

  // ==========================================================
  // Input (게임 좌표)
  // ==========================================================

  pointerDown(mx: number, my: number): PickResult {
    if (this.state.draggingItem) {
      return {type: 'none'};
    }

    const result = pointerDown(this.runtime, this.hudRects, mx, my);

    if (result.type === 'hud') {
      this.pause();
    }

    return result;
  }

  pointerMove(mx: number, my: number) {
    pointerMove(this.state, mx, my);
  }

  pointerUp(mx: number, my: number): DropOutcome {
    const outcome = finishDrag(this.runtime, mx, my);

    if (outcome.type === 'revert' || outcome.type === 'place') {
      /* 고스트가 제자리로 날아가는 동안 장면에서 숨기고 멈춰 둔다 */
      this.state.settlingItem = outcome.item;
    }

    return outcome;
  }

  /* 고스트 애니메이션이 끝나면 호출: 장면에 상자를 다시 그린다 */
  endSettle() {
    this.state.settlingItem = null;
  }

  /* 일시정지 등으로 드래그가 끊기면 원래 자리로 돌려놓는다 */
  cancelDrag() {
    const item = this.state.draggingItem;

    if (!item) {
      return;
    }

    pointerMove(
      this.state,
      this.state.originalX + this.state.dragOffsetX,
      this.state.originalY + this.state.dragOffsetY,
    );

    this.state.draggingItem = null;
    this.state.draggingSource = null;
  }

  // ==========================================================
  // Draw
  // ==========================================================

  draw(c: SkCanvas, theme: GameTheme) {
    const state = this.state;

    const colors = THEME_COLORS[theme];

    const now = Date.now();

    drawBackground(c, colors);

    this.hudRects = drawHud(c, state, colors, theme, t);

    drawConveyor(c, state, colors, BELT_END_X);

    drawWarehouse(c, state, colors, t('floor'), now);

    drawItemList(c, state, state.items, colors);

    drawItemList(c, state, state.stackedItems, colors);

    drawDropZones(c, state, colors, getHoverZone(state), t, now);

    drawFlash(c, state);

    drawScoreEffects(c, state);
  }

  /* 손에 든 상자 그림. (0,0)이 상자 좌상단이 되도록 기록한다. */
  recordGhost(item: Item, theme: GameTheme): SkPicture {
    const recorder = Skia.PictureRecorder();

    const c = recorder.beginRecording(
      Skia.XYWHRect(-40, -40, item.size + 80, item.size + 80),
    );

    c.translate(-item.x, -item.y);

    drawItem(c, item, THEME_COLORS[theme], true);

    return recorder.finishRecordingAsPicture();
  }
}
