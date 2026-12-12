/*
 * 웹 src/game/render.ts 를 Skia로 옮긴 렌더러.
 *
 * - 상자/라벨/묶음/파손 표시/창고/HUD는 웹과 같은 모양.
 * - 컨베이어(레일, 롤러, 슈트), 드롭존(카드, 적재 게이지, 호버/성공/실패 연출),
 *   상자 팝 애니메이션은 모바일용으로 더 다듬었다.
 * - 매 프레임 그대로인 그림(벨트, 상자, RT 카드)은 한 번만 그려 두고 다시 쓴다.
 *   Skia 호출 하나하나가 JS → 네이티브 호출이라, 쌓이면 프레임이 밀린다.
 * - 한글은 Paragraph(시스템 폰트 폴백)로 그린다. matchFont는 한글 글리프가 없을 수 있다.
 */

import {
  BlurStyle,
  ClipOp,
  FilterMode,
  FontWeight,
  MipmapMode,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
} from '@shopify/react-native-skia';

import type {
  SkCanvas,
  SkImage,
  SkMaskFilter,
  SkPaint,
  SkParagraph,
  SkPath,
  SkPicture,
  SkShader,
} from '@shopify/react-native-skia';

import type {DropZone, FlashType, GameState, Item} from './types';

import {
  BELT_HEIGHT,
  BELT_Y,
  GAME_HEIGHT,
  GAME_WIDTH,
  MAX_STACK,
  RT_CHANGE_THRESHOLD,
  WAREHOUSE_H,
  WAREHOUSE_W,
  WAREHOUSE_X,
  WAREHOUSE_Y,
} from './constants';

import {
  getReplaceButtonRect,
  getReplaceMotion,
  getZoneAccuracy,
  REPLACE_LANDED,
} from './dropzone';

import {
  FLASH_X,
  getFlashAlpha,
  getFlashMaxWidth,
  wrapText,
} from './flash';

import {isInWarehouse} from './warehouse';

import type {Rect} from './input';

export type GameTheme = 'light' | 'dark';

export const THEME_COLORS = {
  light: {
    defaultText: '#333333',
    background: '#f3f4f6',
    warehouse: '#e7e5e4',
    warehouseBorder: '#a8a29e',
    warehouseHover: '#fef3c7',
    warehouseHoverBorder: '#d97706',
    warehouseText: '#374151',
    label: '#fffdf7',
    labelText: '#1c1917',
    labelHiddenText: '#78716c',
    badge: '#1c1917',
    badgeText: '#ffffff',
    conveyor: '#9ca3af',
    conveyorLine: '#d1d5db',
    rail: '#4b5563',
    railHighlight: '#9ca3af',
    zone: '#e5e7eb',
    zoneHover: '#fef9c3',
    zoneBorder: '#6b7280',
    zoneText: '#111827',
    gaugeTrack: 'rgba(0, 0, 0, 0.12)',
    secondaryText: '#4b5563',
    pauseButton: '#374151',
  },

  dark: {
    defaultText: '#ffffff',
    background: '#17191d',
    warehouse: '#30343b',
    warehouseBorder: '#4b525d',
    warehouseHover: '#3a3524',
    warehouseHoverBorder: '#facc15',
    warehouseText: '#f3f4f6',
    label: '#f8f6f0',
    labelText: '#111827',
    labelHiddenText: '#6b7280',
    badge: '#facc15',
    badgeText: '#111827',
    conveyor: '#454a54',
    conveyorLine: '#626975',
    rail: '#23262c',
    railHighlight: '#5b616c',
    zone: '#252930',
    zoneHover: '#3a3524',
    zoneBorder: '#737b87',
    zoneText: '#f9fafb',
    gaugeTrack: 'rgba(255, 255, 255, 0.12)',
    secondaryText: '#d1d5db',
    pauseButton: '#f3f4f6',
  },
} satisfies Record<GameTheme, Record<string, string>>;

type Colors = (typeof THEME_COLORS)['light'];

// ============================================================
// Paint / Shape helpers
// ============================================================

const sharedPaint = Skia.Paint();

const colorCache = new Map<string, ReturnType<typeof Skia.Color>>();

function getColor(color: string) {
  let value = colorCache.get(color);

  if (!value) {
    value = Skia.Color(color);
    colorCache.set(color, value);
  }

  return value;
}

function resetPaint() {
  const p = sharedPaint;

  p.setAntiAlias(true);
  p.setShader(null);
  p.setMaskFilter(null);
  p.setPathEffect(null);
  p.setStrokeWidth(1);
  p.setStrokeCap(StrokeCap.Butt);
  p.setStrokeJoin(StrokeJoin.Miter);

  return p;
}

function fill(color: string, alpha?: number): SkPaint {
  const p = resetPaint();

  p.setStyle(PaintStyle.Fill);
  p.setColor(getColor(color));

  if (alpha !== undefined) {
    p.setAlphaf(alpha);
  }

  return p;
}

function stroke(color: string, width: number, alpha?: number): SkPaint {
  const p = fill(color, alpha);

  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);

  return p;
}

function rrect(x: number, y: number, w: number, h: number, r: number) {
  return Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r);
}

function rect(x: number, y: number, w: number, h: number) {
  return Skia.XYWHRect(x, y, w, h);
}

const pictureCache = new Map<string, SkPicture>();

/*
 * 바뀌지 않는 그림을 기록해 두고 다시 쓴다.
 * 모양에 영향을 주는 값은 모두 key 에 넣어야 한다.
 */
function getPicture(key: string, draw: (c: SkCanvas) => void) {
  let picture = pictureCache.get(key);

  if (!picture) {
    if (pictureCache.size > 600) {
      pictureCache.clear();
    }

    const recorder = Skia.PictureRecorder();

    draw(recorder.beginRecording(rect(-60, -60, GAME_WIDTH + 120, GAME_HEIGHT + 120)));

    picture = recorder.finishRecordingAsPicture();
    pictureCache.set(key, picture);
  }

  return picture;
}

const blurCache = new Map<number, SkMaskFilter>();

function blur(sigma: number) {
  let f = blurCache.get(sigma);

  if (!f) {
    f = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true);
    blurCache.set(sigma, f);
  }

  return f;
}

const shaderCache = new Map<string, SkShader>();

/* 0 → h 세로 그라데이션 (로컬 좌표). 캐시해서 매 프레임 새로 만들지 않는다. */
function verticalGradient(h: number, top: string, bottom: string) {
  const key = `${h}|${top}|${bottom}`;

  let s = shaderCache.get(key);

  if (!s) {
    s = Skia.Shader.MakeLinearGradient(
      {x: 0, y: 0},
      {x: 0, y: h},
      [Skia.Color(top), Skia.Color(bottom)],
      null,
      TileMode.Clamp,
    );

    shaderCache.set(key, s);
  }

  return s;
}

let beltShader: SkShader | null = null;

function beltShading(h: number) {
  if (!beltShader) {
    beltShader = Skia.Shader.MakeLinearGradient(
      {x: 0, y: 0},
      {x: 0, y: h},
      [
        Skia.Color('rgba(0, 0, 0, 0.22)'),
        Skia.Color('rgba(255, 255, 255, 0.06)'),
        Skia.Color('rgba(0, 0, 0, 0.28)'),
      ],
      [0, 0.5, 1],
      TileMode.Clamp,
    );
  }

  return beltShader;
}

const shadeCache = new Map<string, string>();

/* "#rrggbb" 색을 amount(-1~1)만큼 어둡게/밝게 (웹과 동일) */
function shade(hex: string, amount: number) {
  const key = `${hex}|${amount}`;

  const cached = shadeCache.get(key);

  if (cached) {
    return cached;
  }

  const n = parseInt(hex.slice(1), 16);

  const mix = (c: number) =>
    Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);

  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);

  const value = `rgb(${r}, ${g}, ${b})`;

  shadeCache.set(key, value);

  return value;
}

// ============================================================
// Text
// ============================================================

type TextEntry = {
  p: SkParagraph;
  w: number;
  h: number;
  baseline: number;
};

const textCache = new Map<string, TextEntry>();

function getText(text: string, size: number, bold: boolean, color: string) {
  const key = `${size}|${bold ? 1 : 0}|${color}|${text}`;

  let entry = textCache.get(key);

  if (!entry) {
    if (textCache.size > 500) {
      textCache.clear();
    }

    const builder = Skia.ParagraphBuilder.Make();

    builder.pushStyle({
      color: Skia.Color(color),
      fontSize: size,
      fontStyle: {
        weight: bold ? FontWeight.Bold : FontWeight.Normal,
      },
    });

    builder.addText(text);

    const p = builder.build();

    p.layout(10000);

    const metrics = p.getLineMetrics()[0];

    entry = {
      p,
      w: p.getLongestLine(),
      h: p.getHeight(),
      baseline: metrics ? metrics.baseline : size,
    };

    textCache.set(key, entry);
  }

  return entry;
}

type TextOptions = {
  size: number;
  color: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  baseline?: 'alphabetic' | 'middle';
  alpha?: number;
};

/* Paragraph 너비는 끝 공백을 빼고 재므로, 끝 공백은 따로 더한다 */
export function measureText(text: string, size: number, bold = false) {
  const trimmed = text.replace(/ +$/, '');
  const spaces = text.length - trimmed.length;

  let w = trimmed ? getText(trimmed, size, bold, '#000000').w : 0;

  if (spaces > 0) {
    const space =
      getText('a a', size, bold, '#000000').w -
      getText('aa', size, bold, '#000000').w;

    w += space * spaces;
  }

  return w;
}

function drawText(
  c: SkCanvas,
  text: string,
  x: number,
  y: number,
  opts: TextOptions,
) {
  const e = getText(text, opts.size, !!opts.bold, opts.color);

  const px =
    opts.align === 'center' ? x - e.w / 2 : opts.align === 'right' ? x - e.w : x;

  const py = opts.baseline === 'middle' ? y - e.h / 2 : y - e.baseline;

  const alpha = opts.alpha ?? 1;

  if (alpha <= 0) {
    return;
  }

  if (alpha < 1) {
    /* 범위를 정하지 않으면 글자 하나에 화면 전체 크기의 레이어가 생긴다 */
    c.saveLayer(
      fill('#000000', alpha),
      rect(px - 2, py - 2, e.w + 4, e.h + 4),
    );
    e.p.paint(c, px, py);
    c.restore();
  } else {
    e.p.paint(c, px, py);
  }
}

// ============================================================
// Background
// ============================================================

export function drawBackground(c: SkCanvas, colors: Colors) {
  c.drawRect(rect(0, 0, GAME_WIDTH, GAME_HEIGHT), fill(colors.background));
}

// ============================================================
// Conveyor
// ============================================================

export function drawConveyor(
  c: SkCanvas,
  state: GameState,
  colors: Colors,
  beltEndX: number,
) {
  const key = `${colors.conveyor}|${beltEndX}`;

  c.drawPicture(
    getPicture(`belt|${key}`, pc => drawBeltSurface(pc, colors, beltEndX)),
  );

  /* 움직이는 사선: 같은 그림을 옆으로 밀기만 한다 */
  c.save();
  c.clipRect(rect(0, BELT_Y, beltEndX, BELT_HEIGHT), ClipOp.Intersect, true);
  c.translate(state.beltOffset, 0);
  c.drawPicture(
    getPicture(`beltLines|${key}`, pc => drawBeltLines(pc, colors, beltEndX)),
  );
  c.restore();

  c.drawPicture(
    getPicture(`beltFrame|${key}`, pc => drawBeltFrame(pc, colors, beltEndX)),
  );
}

function drawBeltSurface(c: SkCanvas, colors: Colors, beltEndX: number) {
  const y0 = BELT_Y;
  const h = BELT_HEIGHT;

  /* 벨트 아래 그림자 */
  const shadow = fill('#000000', 0.18);
  shadow.setMaskFilter(blur(6));
  c.drawRect(rect(0, y0 + 6, beltEndX, h), shadow);

  /* 벨트 표면 */
  c.drawRect(rect(0, y0, beltEndX, h), fill(colors.conveyor));
}

/* 벨트 사선 (웹과 같은 간격/속도) */
function drawBeltLines(c: SkCanvas, colors: Colors, beltEndX: number) {
  const y0 = BELT_Y;
  const h = BELT_HEIGHT;

  const line = stroke(colors.conveyorLine, 2);

  for (let x = -40; x < beltEndX + 40; x += 40) {
    c.drawLine(x, y0, x + 20, y0 + h, line);
  }
}

/* 벨트 위에 얹히는 음영, 레일, 슈트 */
function drawBeltFrame(c: SkCanvas, colors: Colors, beltEndX: number) {
  const y0 = BELT_Y;
  const h = BELT_HEIGHT;

  /* 표면 입체감: 가운데 밝고 위아래 어둡게 */
  c.save();
  c.translate(0, y0);

  const shading = resetPaint();
  shading.setShader(beltShading(h));
  c.drawRect(rect(0, 0, beltEndX, h), shading);

  c.restore();

  /* 위/아래 레일 */
  const railH = 7;

  c.drawRect(rect(0, y0 - railH, beltEndX, railH), fill(colors.rail));
  c.drawRect(rect(0, y0 + h, beltEndX, railH), fill(colors.rail));

  c.drawLine(0, y0 - railH + 1, beltEndX, y0 - railH + 1, stroke(colors.railHighlight, 1));
  c.drawLine(0, y0 + h + 1, beltEndX, y0 + h + 1, stroke(colors.railHighlight, 1));

  /* 레일 볼트 (벨트와 같은 속도로 흐르지 않는 고정 장식) */
  const bolt = fill(colors.railHighlight, 0.7);

  for (let x = 24; x < beltEndX - 10; x += 80) {
    c.drawCircle(x, y0 - railH / 2, 1.6, bolt);
    c.drawCircle(x, y0 + h + railH / 2, 1.6, bolt);
  }

  /* 끝 롤러 */
  c.drawRRect(
    rrect(beltEndX - 6, y0 - railH, 12, h + railH * 2, 6),
    fill(colors.rail),
  );

  /* 벨트 끝 → 창고 슈트 */
  const chuteX = beltEndX + 6;
  const chuteW = WAREHOUSE_X - chuteX;

  if (chuteW > 0) {
    c.drawRect(rect(chuteX, y0 + 18, chuteW, h - 36), fill(colors.conveyorLine, 0.55));

    const arrow = stroke(colors.railHighlight, 2);
    arrow.setStrokeCap(StrokeCap.Round);

    const ax = chuteX + chuteW / 2;
    const ay = y0 + h / 2;

    c.drawLine(ax - 3, ay - 6, ax + 3, ay, arrow);
    c.drawLine(ax + 3, ay, ax - 3, ay + 6, arrow);
  }
}

// ============================================================
// Warehouse
// ============================================================

export function drawWarehouse(
  c: SkCanvas,
  state: GameState,
  colors: Colors,
  label: string,
  now: number,
) {
  /* 창고 상자를 끌고 창고 위에 있으면 바닥을 강조한다. */
  const dragging = state.draggingItem;

  const hovering =
    !!dragging &&
    state.draggingSource === state.stackedItems &&
    isInWarehouse(dragging.x + dragging.size / 2, dragging.y + dragging.size / 2);

  const box = rrect(WAREHOUSE_X, WAREHOUSE_Y, WAREHOUSE_W, WAREHOUSE_H, 8);

  c.drawRRect(box, fill(hovering ? colors.warehouseHover : colors.warehouse));

  /* 거의 다 찼으면 테두리가 빨갛게 깜빡인다 */
  const count = state.stackedItems.length;
  const danger = count >= MAX_STACK - 5;

  const border = stroke(
    hovering
      ? colors.warehouseHoverBorder
      : danger
      ? '#ef4444'
      : colors.warehouseBorder,
    hovering ? 2 : danger ? 2.5 : 1,
    danger && !hovering ? 0.55 + 0.45 * Math.sin(now / 160) : undefined,
  );

  if (hovering) {
    border.setPathEffect(Skia.PathEffect.MakeDash([6, 4], 0));
  }

  c.drawRRect(
    rrect(WAREHOUSE_X + 0.5, WAREHOUSE_Y + 0.5, WAREHOUSE_W - 1, WAREHOUSE_H - 1, 8),
    border,
  );

  drawText(c, `${label} (${count}/${MAX_STACK})`, WAREHOUSE_X + WAREHOUSE_W / 2, WAREHOUSE_Y - 10, {
    size: 18,
    bold: true,
    color: danger ? '#ef4444' : colors.warehouseText,
    align: 'center',
  });
}

// ============================================================
// Item
// ============================================================

function drawBrokenMark(c: SkCanvas, s: number) {
  const p = stroke('#dc2626', 4, 0.85);
  p.setStrokeCap(StrokeCap.Round);

  const pad = 8;

  c.drawLine(pad, pad, s - pad, s - pad, p);
  c.drawLine(s - pad, pad, pad, s - pad, p);
}

const TAPE_COLOR = '#fbc91b';

/*
 * 입체 상자의 치수 (웹과 동일). 클릭 영역(size x size)을 벗어나지 않게
 * 앞면을 왼쪽 아래에 두고, 윗면과 옆면을 남는 공간에 그린다.
 */
function getBoxFaces(s: number) {
  const depthX = Math.round(s * 0.18);
  const depthY = Math.round(s * 0.24);

  return {
    depthX,
    depthY,
    frontW: s - depthX,
    frontH: s - depthY,
  };
}

function polygon(points: [number, number][]) {
  return Skia.Path.Polygon(
    points.map(([x, y]) => ({x, y})),
    true,
  );
}

type BoxPaths = {
  outline: SkPath;
  top: SkPath;
  side: SkPath;
  topTape: SkPath;
  tapeX: number;
  tapeW: number;
};

const boxPathCache = new Map<number, BoxPaths>();

/* 상자 면의 경로 (로컬 좌표). 캐시해서 매 프레임 새로 만들지 않는다. */
function getBoxPaths(s: number) {
  let paths = boxPathCache.get(s);

  if (!paths) {
    const {depthX, depthY, frontW} = getBoxFaces(s);

    const sideBottom = s - depthY;
    const tapeW = Math.round(s * 0.22);
    const tapeX = (frontW - tapeW) / 2;

    paths = {
      outline: polygon([
        [0, depthY],
        [depthX, 0],
        [s, 0],
        [s, sideBottom],
        [frontW, s],
        [0, s],
      ]),
      top: polygon([
        [0, depthY],
        [depthX, 0],
        [s, 0],
        [frontW, depthY],
      ]),
      side: polygon([
        [frontW, depthY],
        [s, 0],
        [s, sideBottom],
        [frontW, s],
      ]),
      topTape: polygon([
        [tapeX, depthY],
        [tapeX + depthX, 0],
        [tapeX + depthX + tapeW, 0],
        [tapeX + tapeW, depthY],
      ]),
      tapeX,
      tapeW,
    };

    boxPathCache.set(s, paths);
  }

  return paths;
}

/* 택배상자 한 개의 몸통: 그림자, 앞면/윗면/옆면, 노란 테이프 */
function drawBoxBody(
  c: SkCanvas,
  x: number,
  y: number,
  s: number,
  color: string,
  lifted: boolean,
) {
  const {depthY, frontW, frontH} = getBoxFaces(s);
  const {outline, top, side, topTape, tapeX, tapeW} = getBoxPaths(s);

  c.save();
  c.translate(x, y);

  /* 바닥 그림자 (상자 전체 윤곽) */
  c.save();
  c.translate(lifted ? 5 : 2, lifted ? 10 : 2);

  const shadow = fill('#000000', 0.35);
  shadow.setMaskFilter(blur(lifted ? 7 : 2));
  c.drawPath(outline, shadow);

  c.restore();

  /* 앞면: 아래로 갈수록 어둡게 */
  c.save();
  c.translate(0, depthY);

  const front = fill('#000000');
  front.setShader(
    verticalGradient(frontH, shade(color, 0.06), shade(color, -0.12)),
  );
  c.drawRect(rect(0, 0, frontW, frontH), front);

  c.restore();

  /* 골판지 세로 결 */
  const grain = fill('rgba(90, 55, 20, 0.07)');

  for (let gx = 2; gx < frontW; gx += 4) {
    c.drawRect(rect(gx, depthY, 1, frontH), grain);
  }

  /* 윗면은 빛을 받아 가장 밝고, 옆면은 그늘져서 가장 어둡다 */
  c.drawPath(top, fill(shade(color, 0.32)));
  c.drawPath(side, fill(shade(color, -0.32)));

  /* 노란 테이프: 윗면을 비스듬히 지나 앞면으로 꺾인다 */
  c.drawRect(rect(tapeX, depthY, tapeW, frontH), fill(TAPE_COLOR));
  c.drawPath(topTape, fill(shade(TAPE_COLOR, 0.4)));

  /* 세 면이 만나는 모서리 */
  const edge = stroke('rgba(80, 45, 10, 0.4)', 1);

  c.drawLine(0, depthY, frontW, depthY, edge);
  c.drawLine(frontW, depthY, s, 0, edge);
  c.drawLine(frontW, depthY, frontW, s, edge);

  const border = stroke(shade(color, -0.5), 1);
  border.setStrokeJoin(StrokeJoin.Round);
  c.drawPath(outline, border);

  c.restore();
}

/*
 * 상자 몸통 이미지. 그림자(흐림)와 골판지 결까지 매번 그리면 무거워서,
 * 색마다 한 번만 화면 해상도로 그려 두고 이미지로 찍는다.
 */
const SPRITE_PAD = 10;

let spriteScale = 2;

const boxSprites = new Map<string, SkImage>();

/* 논리 1px 이 실제 화면에서 몇 px 인지 (회전/창 크기가 바뀌면 다시 부른다) */
export function setRenderScale(scale: number) {
  if (scale > 0 && scale !== spriteScale) {
    spriteScale = scale;
    boxSprites.clear();
  }
}

function getBoxSprite(s: number, color: string) {
  const key = `${s}|${color}`;

  let sprite = boxSprites.get(key);

  if (!sprite) {
    const pixels = Math.ceil((s + SPRITE_PAD * 2) * spriteScale);

    /* CPU 표면이라 JS 스레드에서 만들어 UI 스레드에서 써도 된다 */
    const surface = Skia.Surface.Make(pixels, pixels);

    if (!surface) {
      return null;
    }

    const c = surface.getCanvas();

    c.scale(spriteScale, spriteScale);
    drawBoxBody(c, SPRITE_PAD, SPRITE_PAD, s, color, false);
    surface.flush();

    sprite = surface.makeImageSnapshot();
    boxSprites.set(key, sprite);
  }

  return sprite;
}

function drawBoxSprite(
  c: SkCanvas,
  x: number,
  y: number,
  s: number,
  color: string,
) {
  const sprite = getBoxSprite(s, color);

  if (!sprite) {
    drawBoxBody(c, x, y, s, color, false);
    return;
  }

  const pixels = sprite.width();
  const size = pixels / spriteScale;

  c.drawImageRectOptions(
    sprite,
    rect(0, 0, pixels, pixels),
    rect(x - SPRITE_PAD, y - SPRITE_PAD, size, size),
    FilterMode.Linear,
    MipmapMode.None,
  );
}

/* pop(1→0) 동안 살짝 튀어 오르는 배율 */
function popScale(pop: number | undefined) {
  if (!pop) {
    return 1;
  }

  return 1 + 0.16 * Math.sin(Math.PI * (1 - pop));
}

export function drawItem(
  c: SkCanvas,
  item: Item,
  colors: Colors,
  lifted = false,
) {
  const groupSize = item.group?.items.length ?? 1;

  const s = item.size;

  const scale = lifted ? 1 : popScale(item.pop);

  c.save();

  if (scale !== 1) {
    c.translate(item.x + s / 2, item.y + s / 2);
    c.scale(scale, scale);
    c.translate(-(item.x + s / 2), -(item.y + s / 2));
  }

  /* 묶음은 뒤 상자부터 그린다 */
  for (let i = groupSize - 1; i >= 0; i--) {
    const x = item.x - i * 6;
    const y = item.y - i * 6;

    if (lifted) {
      drawBoxBody(c, x, y, s, item.color, i === groupSize - 1);
    } else {
      drawBoxSprite(c, x, y, s, item.color);
    }
  }

  const label = item.revealed ? item.itemNo : '???';

  c.translate(item.x, item.y);
  c.drawPicture(
    getPicture(
      `label|${colors.label}|${s}|${label}|${item.broken}|${groupSize}`,
      pc => drawItemFront(pc, item, groupSize, colors),
    ),
  );

  c.restore();
}

/* 상자 앞면에 붙는 것들: 운송장, 파손 표시, 묶음 개수 */
function drawItemFront(
  c: SkCanvas,
  item: Item,
  groupSize: number,
  colors: Colors,
) {
  const s = item.size;

  /* 운송장 라벨: 앞면에 붙인다 */
  const {depthY, frontW} = getBoxFaces(s);

  const labelX = 3;
  const labelY = depthY + s * 0.1;
  const labelW = frontW - 6;
  const labelH = s * 0.38;

  const label = rrect(labelX, labelY, labelW, labelH, 3);

  c.drawRRect(label, fill(colors.label));
  c.drawRRect(label, stroke('rgba(0, 0, 0, 0.18)', 1));

  drawText(c, item.revealed ? item.itemNo : '???', labelX + labelW / 2, labelY + labelH / 2 + 1, {
    size: 15,
    bold: true,
    color: item.revealed ? colors.labelText : colors.labelHiddenText,
    align: 'center',
    baseline: 'middle',
  });

  if (item.broken) {
    drawBrokenMark(c, s);
  }

  /* 묶음 개수 배지 (오른쪽 위) */
  if (groupSize > 1) {
    const cx = s - 2;
    const cy = 2;

    c.drawCircle(cx, cy, 10, fill(colors.badge));
    c.drawCircle(cx, cy, 10, stroke(colors.label, 2));

    drawText(c, String(groupSize), cx, cy + 1, {
      size: 12,
      bold: true,
      color: colors.badgeText,
      align: 'center',
      baseline: 'middle',
    });
  }
}

function isHeld(item: Item, target: Item | null) {
  return (
    !!target &&
    (item === target || (!!item.group && item.group === target.group))
  );
}

export function drawItemList(
  c: SkCanvas,
  state: GameState,
  list: Item[],
  colors: Colors,
) {
  for (const item of list) {
    if (item.group && item.group.leader !== item) {
      continue;
    }

    /* 손에 든 상자는 UI 스레드 레이어(고스트)가 따로 그린다 */
    if (isHeld(item, state.draggingItem) || isHeld(item, state.settlingItem)) {
      continue;
    }

    drawItem(c, item, colors);
  }
}

// ============================================================
// Drop zones
// ============================================================

const ZONE_ACCENT: Record<string, string> = {
  '-1': '#ef4444',
  '-2': '#a855f7',
};

/* 칸 이름. 길면(오분류/파손 번역) 단어마다 줄을 나누고, 그래도 넘치면 글자를 줄인다. */
function drawZoneName(
  c: SkCanvas,
  name: string,
  cx: number,
  cy: number,
  maxWidth: number,
  color: string,
) {
  const fits = measureText(name, 16, true) <= maxWidth;
  const lines = fits ? [name] : name.split(' ');

  const widest = Math.max(...lines.map(line => measureText(line, 16, true)));

  const size = Math.min(
    lines.length > 1 ? 13 : 16,
    (16 * maxWidth) / Math.max(widest, 1),
  );

  const lineH = 14;

  lines.forEach((line, i) => {
    drawText(c, line, cx, cy + (i - (lines.length - 1) / 2) * lineH, {
      size,
      bold: true,
      color,
      align: 'center',
      baseline: 'middle',
    });
  });
}

/* 교체 중인 RT 의 빈자리: 점선 칸, 안내 문구, 진행 막대, 완료 표시 */
function drawReplaceSlot(
  c: SkCanvas,
  zone: DropZone,
  colors: Colors,
  label: string,
) {
  const {x, w, h, originalY: y} = zone;
  const progress = zone.replaceProgress;

  const outline = stroke(colors.zoneBorder, 1);
  outline.setPathEffect(Skia.PathEffect.MakeDash([5, 4], 0));
  c.drawRRect(rrect(x + 0.5, y + 0.5, w - 1, h - 1, 8), outline);

  drawText(c, label, x + w / 2, y + 85, {
    size: 12,
    bold: true,
    color: '#888888',
    align: 'center',
  });

  c.drawRRect(rrect(x, y + 91, w, 4, 2), fill(colors.gaugeTrack));
  c.drawRRect(rrect(x, y + 91, w * progress, 4, 2), fill('#22c55e'));

  /* 새 RT 가 자리 잡으면 초록 테두리가 퍼지며 사라진다 */
  if (progress >= REPLACE_LANDED) {
    const u = (progress - REPLACE_LANDED) / (1 - REPLACE_LANDED);
    const spread = 2 + u * 8;

    c.drawRRect(
      rrect(x - spread, y - spread, w + spread * 2, h + spread * 2, 8 + spread),
      stroke('#22c55e', 3, 1 - u),
    );
  }
}

/* RT 카드 한 장. (0,0) 이 카드 왼쪽 위다. */
function drawZoneCard(
  c: SkCanvas,
  zone: DropZone,
  hovered: boolean,
  colors: Colors,
) {
  const {w, h} = zone;
  const card = rrect(0, 0, w, h, 8);

  /* 카드 그림자 */
  const shadow = fill('#000000', hovered ? 0.3 : 0.16);
  shadow.setMaskFilter(blur(hovered ? 6 : 2));
  c.drawRRect(rrect(0, hovered ? 4 : 2, w, h, 8), shadow);

  c.drawRRect(card, fill(hovered ? colors.zoneHover : colors.zone));

  c.save();
  c.clipRRect(card, ClipOp.Intersect, true);

  /* 파손/오분류 칸은 위쪽 색 띠로 구분 */
  const accent = ZONE_ACCENT[String(zone.itemNo)];

  if (accent) {
    c.drawRect(rect(0, 0, w, 4), fill(accent));
  }

  /* 적재 게이지 */
  const ratio = Math.min(1, zone.count / zone.capacity);

  c.drawRect(rect(6, h - 8, w - 12, 4), fill(colors.gaugeTrack));

  if (ratio > 0) {
    c.drawRect(
      rect(6, h - 8, (w - 12) * ratio, 4),
      fill(ratio < 0.7 ? '#22c55e' : ratio < 0.9 ? '#facc15' : '#ef4444'),
    );
  }

  /* 성공/실패 번쩍임 */
  if (zone.flash) {
    c.drawRect(
      rect(0, 0, w, h),
      fill(zone.flashGood ? '#22c55e' : '#ef4444', zone.flash * 0.5),
    );
  }

  c.restore();

  const border = stroke(
    hovered ? '#facc15' : colors.zoneBorder,
    hovered ? 3 : 1,
  );

  c.drawRRect(rrect(0.5, 0.5, w - 1, h - 1, 8), border);

  drawZoneName(c, zone.name, w / 2, h / 2 - 2, w - 8, colors.zoneText);

  drawText(c, `${zone.count}/${zone.capacity}`, w / 2, -5, {
    size: 12,
    color: colors.zoneText,
    align: 'center',
  });

  drawText(c, `${getZoneAccuracy(zone)}%`, w / 2, 65, {
    size: 12,
    color: colors.secondaryText,
    align: 'center',
  });
}

export function drawDropZones(
  c: SkCanvas,
  state: GameState,
  colors: Colors,
  hoverZone: DropZone | null,
  t: (key: string) => string,
  now: number,
) {
  for (const zone of state.dropZones) {
    const shake = zone.shake ? Math.sin(now / 22) * 5 * zone.shake : 0;

    const x = zone.x + shake;
    const y = zone.y;
    const w = zone.w;
    const h = zone.h;

    const hovered = zone === hoverZone;

    c.save();

    if (zone.replacing) {
      drawReplaceSlot(c, zone, colors, t('changingRt'));

      const {tilt} = getReplaceMotion(zone.replaceProgress);
      c.rotate((tilt * 180) / Math.PI, x + w / 2, y + h / 2);
    }

    c.translate(x, y);

    /* 번쩍이는 동안만 직접 그리고, 평소에는 기록해 둔 카드를 쓴다 */
    if (zone.flash) {
      drawZoneCard(c, zone, hovered, colors);
    } else {
      const key = [
        'zone',
        colors.zone,
        zone.itemNo,
        zone.name,
        w,
        h,
        zone.count,
        zone.capacity,
        getZoneAccuracy(zone),
        hovered,
      ].join('|');

      c.drawPicture(
        getPicture(key, pc => drawZoneCard(pc, zone, hovered, colors)),
      );
    }

    c.restore();

    if (!zone.replacing && zone.count >= RT_CHANGE_THRESHOLD) {
      const b = getReplaceButtonRect(zone);

      const pulse = 0.5 + 0.5 * Math.sin(now / 180);

      const glow = fill('#facc15', 0.35 * pulse);
      glow.setMaskFilter(blur(5));
      c.drawRRect(rrect(b.x + shake - 2, b.y - 2, b.w + 4, b.h + 4, 8), glow);

      c.drawRRect(rrect(b.x + shake, b.y, b.w, b.h, 6), fill('#facc15'));

      drawText(c, t('changeRt'), b.x + shake + b.w / 2, b.y + b.h / 2, {
        size: 12,
        bold: true,
        color: '#000000',
        align: 'center',
        baseline: 'middle',
      });
    }
  }
}

// ============================================================
// HUD
// ============================================================

/* HUD를 그리고, 누르면 일시정지되는 영역(시간 + 일시정지 버튼)을 돌려준다. */
export function drawHud(
  c: SkCanvas,
  state: GameState,
  colors: Colors,
  theme: GameTheme,
  t: (key: string) => string,
): Rect[] {
  const prefix = `${t('line')} ${state.currentStage + 1} / ${t('performance')}: `;

  drawText(c, prefix, 20, 30, {size: 24, color: colors.zoneText});

  const prefixWidth = measureText(prefix, 24);

  const scale = 1 + state.scoreBounce * 0.03;

  c.save();
  c.translate(20 + prefixWidth, 30);
  c.scale(scale, scale);

  drawText(c, String(state.score), 0, 0, {
    size: 26,
    bold: true,
    color: '#facc15',
  });

  c.restore();

  const minutes = Math.floor(state.remainTime / 60);
  const seconds = state.remainTime % 60;

  const prefixText = t('untilLeaving');
  const secondsText = `${minutes}:${String(seconds).padStart(2, '0')}`;

  const timePrefixWidth = measureText(prefixText, 24);
  const timeWidth = timePrefixWidth + measureText(secondsText, 24) + 5;

  const isDark = theme === 'dark';

  let timeColor = isDark ? '#00ff00' : '#008000';

  if (state.remainTime > 120) {
    timeColor = isDark ? '#ff0000' : '#cc0000';
  } else if (state.remainTime > 90) {
    timeColor = isDark ? '#ffff00' : '#a16207';
  } else if (state.remainTime > 60) {
    timeColor = isDark ? '#ffffff' : '#333333';
  } else if (state.remainTime > 30) {
    timeColor = isDark ? '#66ccff' : '#0077aa';
  }

  drawText(c, prefixText, 20, 60, {size: 24, color: colors.defaultText});
  drawText(c, secondsText, 20 + timePrefixWidth + 5, 60, {
    size: 24,
    color: timeColor,
  });

  /* 일시정지 버튼: 웹보다 크게, 동그란 배경을 깔아 누르기 쉽게 */
  const pauseButton = {x: 20 + timeWidth + 14, y: 34, w: 36, h: 36};

  const cx = pauseButton.x + pauseButton.w / 2;
  const cy = pauseButton.y + pauseButton.h / 2;

  c.drawCircle(cx, cy, 18, fill(colors.pauseButton, 0.12));

  const bar = fill(colors.pauseButton);

  c.drawRRect(rrect(cx - 3 - 6, cy - 9, 6, 18, 2), bar);
  c.drawRRect(rrect(cx + 3, cy - 9, 6, 18, 2), bar);

  return [{x: 20, y: 38, w: timeWidth, h: 30}, pauseButton];
}

// ============================================================
// Flash message
// ============================================================

/* 플래시 메시지 종류별 [배경, 글자] 색 */
const FLASH_COLORS: Record<FlashType, [string, string]> = {
  info: ['#2563eb', '#ffffff'],
  success: ['#15803d', '#ffffff'],
  warning: ['#facc15', '#1c1917'],
};

/* 왼쪽 HUD(퇴근까지) 아래, 벨트 위 */
const FLASH_Y = 76;

/* 떠 있는 동안 매 프레임 줄을 다시 나누지 않게 */
let flashLines: {text: string; maxWidth: number; lines: string[]} | null = null;

export function drawFlash(c: SkCanvas, state: GameState) {
  const flash = state.flash;

  if (!flash) {
    return;
  }

  const size = 14;
  const padX = 10;
  const padY = 6;
  const lineHeight = 18;

  const measure = (text: string) => measureText(text, size, true);

  const maxWidth = getFlashMaxWidth(state) - padX * 2;

  if (flashLines?.text !== flash.text || flashLines.maxWidth !== maxWidth) {
    flashLines = {
      text: flash.text,
      maxWidth,
      lines: wrapText(flash.text, maxWidth, measure),
    };
  }

  const {lines} = flashLines;

  const [background, color] = FLASH_COLORS[flash.type];
  const alpha = getFlashAlpha(flash);

  c.drawRRect(
    rrect(
      FLASH_X,
      FLASH_Y,
      Math.max(...lines.map(measure)) + padX * 2,
      lines.length * lineHeight + padY * 2,
      6,
    ),
    fill(background, alpha),
  );

  lines.forEach((line, i) => {
    drawText(
      c,
      line,
      FLASH_X + padX,
      FLASH_Y + padY + lineHeight * (i + 0.5),
      {size, bold: true, color, alpha, baseline: 'middle'},
    );
  });
}

// ============================================================
// Score effects
// ============================================================

export function drawScoreEffects(c: SkCanvas, state: GameState) {
  for (const effect of state.scoreEffects) {
    const max = effect.maxLife ?? 40;

    drawText(c, effect.text, effect.x, effect.y, {
      size: 20,
      bold: true,
      color: effect.text.startsWith('+') ? '#4ade80' : '#ef4444',
      alpha: Math.max(0, Math.min(1, effect.life / max)),
    });
  }
}
