/*
 * 플래시 메시지: 왼쪽 HUD 아래에 잠깐 떴다가 사라지는 안내.
 *
 *   showFlash(state, t('키'))
 *   showFlash(state, t('키'), {type: 'success', duration: 2000})
 *   showFlash(state, t('키'), {once: '키'})   // 한 게임에 한 번만
 *
 * 한 번에 하나만 보이고, 새 메시지가 오면 바로 바뀐다.
 */

import type {FlashType, GameState} from './types';

import {BELT_Y} from './constants';

export const FLASH_DURATION = 4000;

const FADE_IN = 200;
const FADE_OUT = 500;

const MAX_WIDTH = 420;

/* 왼쪽 HUD 와 같은 x */
export const FLASH_X = 20;

/* 위쪽 RT 와 띄울 최소 간격 */
const ZONE_MARGIN = 20;

export type FlashOptions = {
  type?: FlashType;

  /* 보여줄 시간 (ms) */
  duration?: number;

  /* 같은 값으로는 한 게임에 한 번만 보여준다 */
  once?: string;
};

export function showFlash(
  state: GameState,
  text: string,
  options: FlashOptions = {},
) {
  const { type = 'info', duration = FLASH_DURATION, once } = options;

  if (once !== undefined) {
    if (state.shownFlashes.includes(once)) {
      return;
    }

    state.shownFlashes.push(once);
  }

  state.flash = {
    text,
    type,
    duration,
    remaining: duration,
    lastTick: Date.now(),
  };
}

/* 화면 주사율과 상관없이 실제 시간으로 줄인다. 일시정지 중에는 멈춘다. */
export function updateFlash(state: GameState) {
  const flash = state.flash;

  if (!flash) {
    return;
  }

  const now = Date.now();

  /* 탭이나 앱이 가려졌다 돌아와도 한 번에 사라지지 않게 */
  const elapsed = Math.min(100, now - flash.lastTick);

  flash.lastTick = now;

  if (state.paused) {
    return;
  }

  flash.remaining -= elapsed;

  if (flash.remaining <= 0) {
    state.flash = null;
  }
}

export function getFlashAlpha(flash: { duration: number; remaining: number }) {
  return Math.max(
    0,
    Math.min(
      1,
      (flash.duration - flash.remaining) / FADE_IN,
      flash.remaining / FADE_OUT,
    ),
  );
}

/* 위쪽 줄 RT 를 가리지 않는 최대 너비 */
export function getFlashMaxWidth(state: GameState) {
  const topZones = state.dropZones.filter(zone => zone.originalY < BELT_Y);

  const left = Math.min(...topZones.map(zone => zone.x));

  return Math.min(MAX_WIDTH, left - ZONE_MARGIN - FLASH_X);
}

/* 띄어쓰기에서 줄을 바꾼다. 띄어쓰기가 없는 한자/가나는 글자 단위로 바꾼다. */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
) {
  const tokens =
    text.match(
      /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]|[^\s\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]+|\s+/g,
    ) ?? [];

  const lines: string[] = [];
  let line = '';

  for (const token of tokens) {
    if (line.trim() && measure((line + token).trim()) > maxWidth) {
      lines.push(line.trim());
      line = '';
    }

    line += token;
  }

  if (line.trim()) {
    lines.push(line.trim());
  }

  return lines;
}
