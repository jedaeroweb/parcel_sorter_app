/*
 * 웹 src/game/dropzone.ts 포팅.
 * 프레임 단위 lerp(0.1)를 dt 기준(k = dt / 16.67ms)으로 바꿔서
 * 60Hz / 120Hz 기기 모두 같은 속도로 움직이게 했다.
 */

import type {DropZone, GameState} from './types';

import {GAME_HEIGHT, RT_CAPACITY, RT_CHANGE_THRESHOLD} from './constants';

export function getZoneAccuracy(zone: DropZone) {
  const total = zone.success + zone.fail;

  if (total === 0) {
    return '0';
  }

  return ((zone.success / total) * 100).toFixed(0);
}

function makeZone(
  itemNo: string | number,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
): DropZone {
  return {
    itemNo,
    name,
    x,
    y,
    w,
    h,
    count: 0,
    capacity: RT_CAPACITY,
    success: 0,
    fail: 0,
    replacing: false,
    targetX: x,
    targetY: y,
    originalY: y,
    flash: 0,
    shake: 0,
  };
}

/* RT 사이 간격 */
const ZONE_GAP = 30;

/* RT 와 오분류/파손 사이 간격 */
const SPECIAL_ZONE_GAP = 20;

/* 위쪽 RT 가 왼쪽 HUD 와 띄울 최소 간격 */
const HUD_GAP = 20;

/*
 * RT 를 오른쪽(오분류/파손) 쪽으로 붙여 배치한다.
 * 위쪽 줄은 왼쪽 HUD(라인/성과/퇴근까지) 영역(hudRight)을
 * 넘지 않는 개수만 두고, 나머지는 아래쪽 줄로 보낸다.
 */
export function updateDropZones(
  state: GameState,
  beltEndX: number,
  t: (key: string) => string,
  hudRight = 0,
) {
  state.dropZones.length = 0;

  const itemNumbers = state.itemNumbers;

  const zoneWidth = 70;
  const brokenZoneWidth = 100;
  const wrongZoneWidth = 100;

  const gap = ZONE_GAP;

  // 모든 RT 의 오른쪽 끝: 오분류/파손 바로 왼쪽
  const rightEdge =
    beltEndX - Math.max(brokenZoneWidth, wrongZoneWidth) - SPECIAL_ZONE_GAP;

  // 위쪽 줄에 HUD 를 가리지 않고 들어가는 RT 수
  const topAvailable = rightEdge - (hudRight + HUD_GAP);

  const topFit = Math.max(
    1,
    Math.floor((topAvailable + gap) / (zoneWidth + gap)),
  );

  const topCount = Math.min(Math.ceil(itemNumbers.length / 2), topFit);

  itemNumbers.forEach((itemNo, i) => {
    const isTop = i < topCount;

    const rowCount = isTop ? topCount : itemNumbers.length - topCount;
    const col = isTop ? i : i - topCount;

    const rowWidth = rowCount * zoneWidth + (rowCount - 1) * gap;

    const zoneX = rightEdge - rowWidth + col * (zoneWidth + gap);

    const zoneY = isTop ? 20 : 280;

    state.dropZones.push(
      makeZone(itemNo, String(itemNo), zoneX, zoneY, zoneWidth, 50),
    );
  });

  state.dropZones.push(
    makeZone(
      -1,
      t('broken'),
      beltEndX - brokenZoneWidth,
      320,
      brokenZoneWidth,
      40,
    ),
  );

  state.dropZones.push(
    makeZone(-2, t('miss'), beltEndX - wrongZoneWidth, 50, wrongZoneWidth, 50),
  );
}

export function isDropZoneHit(
  item: {x: number; y: number; size: number},
  zone: DropZone,
) {
  return (
    item.x < zone.x + zone.w &&
    item.x + item.size > zone.x &&
    item.y < zone.y + zone.h &&
    item.y + item.size > zone.y
  );
}

export function checkDrop(
  item: {broken: boolean; miss: boolean; itemNo: string},
  zone: DropZone,
) {
  if (item.broken && zone.itemNo !== -1) {
    return null;
  }

  if (!item.broken && zone.itemNo === -1) {
    return null;
  }

  if (zone.itemNo === -2) {
    return item.miss;
  }

  if (zone.itemNo === -1) {
    return item.broken;
  }

  return !item.broken && !item.miss && item.itemNo === zone.itemNo;
}

/* RT 교체 버튼 영역 (그리기와 터치 판정이 같은 값을 쓴다) */
export function getReplaceButtonRect(zone: DropZone) {
  return {
    x: zone.x + 5,
    y: zone.y + 72,
    w: zone.w - 10,
    h: 24,
  };
}

export function canReplaceZone(zone: DropZone) {
  return zone.count >= RT_CHANGE_THRESHOLD && !zone.replacing;
}

export function startReplaceZone(zone: DropZone, height: number) {
  zone.replacing = true;

  zone.targetY = zone.y < height / 2 ? -100 : height + 100;
}

export function updateReplacingZones(state: GameState, k: number) {
  const height = GAME_HEIGHT;

  /* 웹: y += (target - y) * 0.1 (매 프레임) */
  const lerp = 1 - Math.pow(0.9, k);

  for (const zone of state.dropZones) {
    if (zone.flash) {
      zone.flash = Math.max(0, zone.flash - 0.05 * k);
    }

    if (zone.shake) {
      zone.shake = Math.max(0, zone.shake - 0.06 * k);
    }

    if (!zone.replacing) {
      continue;
    }

    zone.y += (zone.targetY - zone.y) * lerp;

    if (Math.abs(zone.targetY - zone.y) < 2) {
      if (zone.targetY < 0 || zone.targetY > height) {
        zone.count = 0;
        zone.success = 0;
        zone.fail = 0;

        state.score += 30;
        state.scoreBounce = 12;

        state.scoreEffects.push({
          text: '+30',
          x: state.scoreEffectX,
          y: 30,
          life: 50,
          maxLife: 50,
        });

        zone.y = zone.originalY < height / 2 ? -100 : height + 100;

        zone.targetY = zone.originalY;
      } else {
        zone.replacing = false;
        zone.y = zone.originalY;
      }
    }
  }
}
