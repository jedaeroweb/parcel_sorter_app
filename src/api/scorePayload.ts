/*
 * 게임 결과 → 점수 제출(POST /v1/scores) 본문 변환과 닉네임 검사.
 * 서버(ScoreCreate 스키마)와 규칙을 맞춘다.
 *  - nickname: NFC 정규화 + 앞뒤 공백 제거 후 2~16자, 제어/포맷 문자 금지
 *  - score: 0 이상 정수
 *  - duration_ms: 1 이상 정수
 *  - stage: 1 이상 정수 (도달한 라인)
 *  - stats: correct + wrong = total
 */

import type {GameResult} from '../game/types';
import type {ScoreSubmit} from './ranking';

export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 16;

/* 제어 문자(Cc)와 보이지 않는 포맷 문자(Cf) */
const INVALID_NICKNAME_CHARS = /[\p{Cc}\p{Cf}]/u;

export type NicknameCheck =
  | {ok: true; nickname: string}
  | {ok: false; reason: 'length' | 'invalidChars'};

/**
 * 입력한 닉네임을 서버 규칙에 맞게 정리하고 검사한다.
 * 비어 있으면 fallback(기본 닉네임)을 쓴다.
 */
export function normalizeNickname(input: string, fallback: string): NicknameCheck {
  const name = (input.normalize('NFC').trim() || fallback).normalize('NFC').trim();

  if (INVALID_NICKNAME_CHARS.test(name)) {
    return {ok: false, reason: 'invalidChars'};
  }

  /* 서버(파이썬 len)와 같게 코드 포인트 기준으로 센다 */
  const length = Array.from(name).length;

  if (length < NICKNAME_MIN_LENGTH || length > NICKNAME_MAX_LENGTH) {
    return {ok: false, reason: 'length'};
  }

  return {ok: true, nickname: name};
}

function toNonNegativeInt(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function buildScorePayload(result: GameResult, nickname: string): ScoreSubmit {
  const correct = toNonNegativeInt(result.correct);
  const wrong = toNonNegativeInt(result.wrong);

  const playTime = Number.isFinite(result.playTime) ? result.playTime : 0;

  return {
    nickname,
    score: toNonNegativeInt(result.score),
    duration_ms: Math.max(1, Math.round(playTime * 1000)),
    stage: Math.max(1, toNonNegativeInt(result.stage)),
    stats: {
      total_packages: correct + wrong,
      correct_packages: correct,
      wrong_packages: wrong,
    },
  };
}
