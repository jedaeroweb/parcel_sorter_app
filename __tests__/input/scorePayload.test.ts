import {
  NICKNAME_MAX_LENGTH,
  buildScorePayload,
  normalizeNickname,
} from '../../src/api/scorePayload';
import type {GameResult} from '../../src/game/types';

const baseResult: GameResult = {
  score: 1234,
  stage: 3,
  accuracy: 87.5,
  playTime: 95.4321,
  correct: 35,
  wrong: 5,
};

describe('normalizeNickname', () => {
  it('앞뒤 공백을 제거한다', () => {
    expect(normalizeNickname('  택배왕  ', '아무개')).toEqual({
      ok: true,
      nickname: '택배왕',
    });
  });

  it('비어 있거나 공백뿐이면 기본 닉네임을 쓴다', () => {
    expect(normalizeNickname('', '아무개')).toEqual({ok: true, nickname: '아무개'});
    expect(normalizeNickname('   ', '아무개')).toEqual({ok: true, nickname: '아무개'});
  });

  it('1자는 길이 오류', () => {
    expect(normalizeNickname('a', '아무개')).toEqual({ok: false, reason: 'length'});
  });

  it('2자, 16자는 통과하고 17자는 길이 오류', () => {
    expect(normalizeNickname('ab', '아무개').ok).toBe(true);
    expect(normalizeNickname('a'.repeat(NICKNAME_MAX_LENGTH), '아무개').ok).toBe(true);
    expect(normalizeNickname('a'.repeat(NICKNAME_MAX_LENGTH + 1), '아무개')).toEqual({
      ok: false,
      reason: 'length',
    });
  });

  it('이모지(서로게이트 쌍)는 한 글자로 센다', () => {
    // UTF-16 길이로는 2지만 코드 포인트로는 1자 → 길이 오류
    expect(normalizeNickname('😀', '아무개')).toEqual({ok: false, reason: 'length'});
    expect(normalizeNickname('😀😀', '아무개').ok).toBe(true);
  });

  it('NFD 한글은 NFC 로 합쳐서 센다', () => {
    const nfd = '한글'.normalize('NFD');
    expect(nfd.length).toBeGreaterThan(2);

    const res = normalizeNickname(nfd, '아무개');
    expect(res).toEqual({ok: true, nickname: '한글'});
  });

  it('제어 문자나 보이지 않는 포맷 문자는 거부한다', () => {
    expect(normalizeNickname('ab\u0007cd', '아무개')).toEqual({
      ok: false,
      reason: 'invalidChars',
    });
    expect(normalizeNickname('ab​cd', '아무개')).toEqual({
      ok: false,
      reason: 'invalidChars',
    });
  });
});

describe('buildScorePayload', () => {
  it('게임 결과를 서버 형식으로 바꾼다 (라인 포함)', () => {
    expect(buildScorePayload(baseResult, '택배왕')).toEqual({
      nickname: '택배왕',
      score: 1234,
      duration_ms: 95432,
      stage: 3,
      stats: {
        total_packages: 40,
        correct_packages: 35,
        wrong_packages: 5,
      },
    });
  });

  it('total = correct + wrong 을 항상 지킨다', () => {
    const p = buildScorePayload({...baseResult, correct: 7, wrong: 0}, 'ab');
    expect(p.stats.total_packages).toBe(
      p.stats.correct_packages + p.stats.wrong_packages,
    );
  });

  it('점수는 0 이상의 정수로 만든다', () => {
    expect(buildScorePayload({...baseResult, score: 99.9}, 'ab').score).toBe(99);
    expect(buildScorePayload({...baseResult, score: -50}, 'ab').score).toBe(0);
    expect(buildScorePayload({...baseResult, score: NaN}, 'ab').score).toBe(0);
  });

  it('플레이 시간은 1ms 이상의 정수', () => {
    expect(buildScorePayload({...baseResult, playTime: 0}, 'ab').duration_ms).toBe(1);
    expect(buildScorePayload({...baseResult, playTime: -3}, 'ab').duration_ms).toBe(1);
    expect(buildScorePayload({...baseResult, playTime: 1.0004}, 'ab').duration_ms).toBe(1000);
  });

  it('라인은 1 이상의 정수', () => {
    expect(buildScorePayload({...baseResult, stage: 0}, 'ab').stage).toBe(1);
    expect(buildScorePayload({...baseResult, stage: 5}, 'ab').stage).toBe(5);
  });

  it('통계 값의 음수/소수를 정리한다', () => {
    const p = buildScorePayload({...baseResult, correct: 3.7, wrong: -1}, 'ab');
    expect(p.stats).toEqual({
      total_packages: 3,
      correct_packages: 3,
      wrong_packages: 0,
    });
  });

  it('모든 숫자 필드는 정수다 (서버 strict 검사)', () => {
    const p = buildScorePayload(
      {...baseResult, score: 10.5, playTime: 12.3456, stage: 2.9},
      'ab',
    );
    for (const v of [
      p.score,
      p.duration_ms,
      p.stage,
      p.stats.total_packages,
      p.stats.correct_packages,
      p.stats.wrong_packages,
    ]) {
      expect(Number.isInteger(v)).toBe(true);
    }
  });
});
