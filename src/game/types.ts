export type ItemGroup = {
  items: Item[];
  leader: Item;
};

export type Item = {
  x: number;
  y: number;
  size: number;

  color: string;
  itemNo: string;

  revealed: boolean;
  revealAttempts: number;

  broken: boolean;
  miss: boolean;

  group?: ItemGroup;

  /* RN 전용 연출 값: 1 → 0 으로 줄어드는 팝 애니메이션 */
  pop?: number;
};

export type DropZone = {
  itemNo: string | number;
  name: string;

  x: number;
  y: number;
  w: number;
  h: number;

  count: number;
  capacity: number;

  success: number;
  fail: number;

  replacing: boolean;
  targetX: number;
  /* 교체 진행도 (0~1) */
  replaceProgress: number;
  /* 교체가 끝나면 받을 점수 (교체 전 채워진 개수) */
  replaceReward: number;
  originalY: number;

  /* RN 전용 연출 값 */
  flash?: number;
  flashGood?: boolean;
  shake?: number;
};

export type Stage = {
  time: number;
  itemCount: number;
  beltSpeed: number;
  brokenChance: number;

  spawnMinDelay: number;
  spawnRandomDelay: number;

  itemHide: number;
  miss: number;

  clearText: string;
};

export type ScoreEffect = {
  text: string;
  x: number;
  y: number;
  life: number;
  maxLife?: number;
};

export type FlashType = 'info' | 'success' | 'warning';

export type FlashMessage = {
  text: string;
  type: FlashType;

  /* 전체 / 남은 시간 (ms) */
  duration: number;
  remaining: number;
  lastTick: number;
};

export type GameState = {
  items: Item[];
  stackedItems: Item[];
  dropZones: DropZone[];

  scoreEffects: ScoreEffect[];

  flash: FlashMessage | null;
  /* once 로 이미 보여준 플래시 */
  shownFlashes: string[];

  currentStage: number;
  /* 게임을 시작한 라인 (0-based) */
  startStage: number;
  finished: boolean;
  paused: boolean;

  remainTime: number;
  lastTick: number;

  beltOffset: number;

  score: number;
  scoreBounce: number;
  scoreEffectX: number;

  draggingItem: Item | null;
  draggingSource: Item[] | null;

  dragOffsetX: number;
  dragOffsetY: number;

  originalX: number;
  originalY: number;

  mouseX: number;
  mouseY: number;

  itemNumbers: string[];

  dropSuccess: number;
  dropFail: number;

  /*
   * RN 전용: 놓은 뒤 제자리로 돌아가는 애니메이션 중인 상자.
   * 그동안은 장면에서 숨기고 벨트에서도 움직이지 않는다.
   */
  settlingItem: Item | null;
};

export type GameResult = {
  score: number;
  stage: number;
  accuracy: number;
  /* 초 단위 */
  playTime: number;

  correct: number;
  wrong: number;
};
