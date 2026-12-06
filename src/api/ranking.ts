/*
 * 랭킹 API 클라이언트.
 *  1) POST /v1/game-sessions          → access_token 발급 (게임 시작 시)
 *  2) POST /v1/scores (Bearer 토큰)    → 점수 제출 (게임 종료 후)
 *  3) GET  /v1/leaderboards/{game_id}  → 전체 순위
 *     GET  /v1/leaderboards/{game_id}/daily → 오늘 순위
 */

import {config} from '../config';
import {t} from '../i18n';

export type GameSession = {
  session_id: string;
  access_token: string;
  expires_in: number;
};

export type ScoreStats = {
  total_packages: number;
  correct_packages: number;
  wrong_packages: number;
};

export type ScoreSubmit = {
  nickname: string;
  score: number;
  duration_ms: number;
  /* 도달한 스테이지(라인) */
  stage: number;
  stats: ScoreStats;
};

export type ScoreResponse = {
  success: boolean;
  rank: number;
  score: number;
  message: string;
};

export type LeaderboardItem = {
  rank: number;
  nickname: string;
  score: number;
  duration_ms: number;
  /* 도달한 스테이지(라인). 예전 기록은 null */
  stage?: number | null;
  /* 정확도(%), 소수 첫째 자리. 예전 기록은 null */
  accuracy?: number | null;
};

export type LeaderboardResponse = {
  game_id: string;
  total: number;
  items: LeaderboardItem[];
};

export type LeaderboardPeriod = 'all' | 'daily';

export class ApiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  init: RequestInit & {token?: string} = {},
): Promise<T> {
  const {token, headers, ...rest} = init;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);

  try {
    const res = await fetch(`${config.apiBaseUrl}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
        ...(headers as Record<string, string> | undefined),
      },
    });

    if (!res.ok) {
      let detail = '';

      try {
        const body = await res.json();
        detail =
          typeof body?.detail === 'string'
            ? body.detail
            : JSON.stringify(body?.detail ?? body);
      } catch {
        // 본문 없음
      }

      throw new ApiError(detail || `HTTP ${res.status}`, res.status);
    }

    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) {
      throw e;
    }

    if ((e as Error)?.name === 'AbortError') {
      throw new ApiError(t('errorTimeout'));
    }

    throw new ApiError(t('errorNetwork'));
  } finally {
    clearTimeout(timer);
  }
}

export function issueGameSession() {
  return request<GameSession>('/v1/game-sessions', {
    method: 'POST',
    body: JSON.stringify({
      game_id: config.gameId,
      platform: config.platform,
      version: config.version,
    }),
  });
}

export function submitScore(token: string, data: ScoreSubmit) {
  return request<ScoreResponse>('/v1/scores', {
    method: 'POST',
    token,
    body: JSON.stringify(data),
  });
}

export function fetchLeaderboard(
  period: LeaderboardPeriod = 'all',
  limit = config.leaderboardLimit,
) {
  const suffix = period === 'daily' ? '/daily' : '';

  return request<LeaderboardResponse>(
    `/v1/leaderboards/${encodeURIComponent(config.gameId)}${suffix}?limit=${limit}`,
  );
}
