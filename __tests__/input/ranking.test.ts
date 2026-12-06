import {
  ApiError,
  fetchLeaderboard,
  issueGameSession,
  submitScore,
} from '../../src/api/ranking';
import {config} from '../../src/config';

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  };
}

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  (globalThis as any).fetch = fetchMock;
});

const payload = {
  nickname: '택배왕',
  score: 1200,
  duration_ms: 60000,
  stage: 2,
  stats: {total_packages: 10, correct_packages: 8, wrong_packages: 2},
};

describe('submitScore', () => {
  it('Bearer 토큰과 라인을 포함한 본문을 POST 한다', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({success: true, rank: 4, score: 1200, message: 'ok'}),
    );

    const res = await submitScore('tok-123', payload);

    expect(res.rank).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${config.apiBaseUrl}/v1/scores`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok-123');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual(payload);
  });

  it('서버 오류 detail(문자열)을 메시지로 던진다', async () => {
    fetchMock.mockResolvedValue(jsonResponse({detail: 'Invalid token'}, 401));

    await expect(submitScore('bad', payload)).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Invalid token',
      status: 401,
    });
  });

  it('검증 오류(detail 배열)는 JSON 으로 담는다', async () => {
    const detail = [{loc: ['body', 'nickname'], msg: 'too short'}];
    fetchMock.mockResolvedValue(jsonResponse({detail}, 422));

    const err = await submitScore('tok', payload).catch(e => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.message).toBe(JSON.stringify(detail));
  });

  it('본문 없는 오류는 HTTP 상태 코드로', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: jest.fn().mockRejectedValue(new Error('no body')),
    });

    await expect(submitScore('tok', payload)).rejects.toMatchObject({
      message: 'HTTP 500',
      status: 500,
    });
  });

  it('네트워크 실패는 연결 불가 메시지', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(submitScore('tok', payload)).rejects.toMatchObject({
      message: '서버에 연결할 수 없습니다',
    });
  });

  it('타임아웃(AbortError)은 시간 초과 메시지', async () => {
    const abort = new Error('aborted');
    abort.name = 'AbortError';
    fetchMock.mockRejectedValue(abort);

    await expect(submitScore('tok', payload)).rejects.toMatchObject({
      message: '요청 시간이 초과되었습니다',
    });
  });
});

describe('issueGameSession', () => {
  it('게임 ID, 플랫폼, 버전을 보낸다', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({session_id: 's1', access_token: 'tok', expires_in: 3600}),
    );

    const res = await issueGameSession();
    expect(res.access_token).toBe('tok');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${config.apiBaseUrl}/v1/game-sessions`);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({
      game_id: config.gameId,
      platform: config.platform,
      version: config.version,
    });
  });
});

describe('fetchLeaderboard', () => {
  it('전체/오늘 순위 URL', async () => {
    fetchMock.mockResolvedValue(jsonResponse({game_id: 'x', total: 0, items: []}));

    await fetchLeaderboard('all', 10);
    await fetchLeaderboard('daily', 20);

    expect(fetchMock.mock.calls[0][0]).toBe(
      `${config.apiBaseUrl}/v1/leaderboards/${config.gameId}?limit=10`,
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      `${config.apiBaseUrl}/v1/leaderboards/${config.gameId}/daily?limit=20`,
    );
  });

  it('라인/정확도 항목을 그대로 돌려준다', async () => {
    const items = [
      {rank: 1, nickname: 'a', score: 10, duration_ms: 1000, stage: 3, accuracy: 92.5},
      {rank: 2, nickname: 'b', score: 5, duration_ms: 2000, stage: null, accuracy: null},
    ];
    fetchMock.mockResolvedValue(jsonResponse({game_id: 'x', total: 2, items}));

    const res = await fetchLeaderboard();
    expect(res.items).toEqual(items);
  });
});
