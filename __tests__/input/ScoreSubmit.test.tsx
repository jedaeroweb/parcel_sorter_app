import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';

import ScoreSubmit from '../../src/ScoreSubmit';
import {ApiError, submitScore} from '../../src/api/ranking';
import type {GameResult} from '../../src/game/types';

jest.mock('../../src/api/ranking', () => {
  const actual = jest.requireActual('../../src/api/ranking');
  return {...actual, submitScore: jest.fn()};
});

const submitScoreMock = submitScore as jest.MockedFunction<typeof submitScore>;

const result: GameResult = {
  score: 1500,
  stage: 4,
  accuracy: 90,
  playTime: 200.5,
  correct: 45,
  wrong: 5,
};

function setup() {
  const getToken = jest.fn().mockResolvedValue('tok-1');
  const resetToken = jest.fn();

  let root!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    root = ReactTestRenderer.create(
      <ScoreSubmit result={result} getToken={getToken} resetToken={resetToken} />,
    );
  });

  const byId = (id: string) => root.root.findByProps({testID: id});
  const queryId = (id: string) => root.root.findAll(n => n.props.testID === id);

  const type = (text: string) =>
    act(() => {
      byId('nickname-input').props.onChangeText(text);
    });

  const press = async () => {
    await act(async () => {
      await byId('submit-score-button').props.onPress();
    });
  };

  const textOf = (id: string) =>
    byId(id)
      .findAllByType(Text)
      .map(n => [].concat(n.props.children).join(''))
      .join('');

  return {root, getToken, resetToken, byId, queryId, type, press, textOf};
}

beforeEach(() => {
  submitScoreMock.mockReset();
});

describe('ScoreSubmit', () => {
  it('입력창은 16자까지만 받는다', () => {
    const {byId} = setup();
    expect(byId('nickname-input').props.maxLength).toBe(16);
  });

  it('닉네임, 점수, 시간, 라인, 통계를 모두 보낸다', async () => {
    submitScoreMock.mockResolvedValue({success: true, rank: 7, score: 1500, message: ''});
    const {type, press, getToken, resetToken, textOf} = setup();

    type('  택배왕  ');
    await press();

    expect(getToken).toHaveBeenCalledTimes(1);
    expect(submitScoreMock).toHaveBeenCalledWith('tok-1', {
      nickname: '택배왕',
      score: 1500,
      duration_ms: 200500,
      stage: 4,
      stats: {total_packages: 50, correct_packages: 45, wrong_packages: 5},
    });
    expect(resetToken).toHaveBeenCalledTimes(1);
    expect(textOf('submit-done')).toContain('7');
  });

  it('닉네임이 비어 있으면 기본 닉네임으로 등록', async () => {
    submitScoreMock.mockResolvedValue({success: true, rank: 1, score: 1500, message: ''});
    const {press} = setup();

    await press();

    expect(submitScoreMock.mock.calls[0][1].nickname).toBe('아무개');
  });

  it('키보드 완료(onSubmitEditing)로도 등록된다', async () => {
    submitScoreMock.mockResolvedValue({success: true, rank: 2, score: 1500, message: ''});
    const {type, byId} = setup();

    type('엔터왕');
    await act(async () => {
      await byId('nickname-input').props.onSubmitEditing();
    });

    expect(submitScoreMock).toHaveBeenCalledTimes(1);
    expect(submitScoreMock.mock.calls[0][1].nickname).toBe('엔터왕');
  });

  it('1자 닉네임은 서버에 보내지 않고 오류를 보여준다', async () => {
    const {type, press, getToken, textOf} = setup();

    type('a');
    await press();

    expect(submitScoreMock).not.toHaveBeenCalled();
    expect(getToken).not.toHaveBeenCalled();
    expect(textOf('submit-error')).toContain('2~16자');
  });

  it('보이지 않는 문자가 있으면 오류', async () => {
    const {type, press, textOf} = setup();

    type('ab​cd');
    await press();

    expect(submitScoreMock).not.toHaveBeenCalled();
    expect(textOf('submit-error')).toContain('쓸 수 없는 문자');
  });

  it('토큰 만료(401)면 새 토큰으로 한 번 더 보낸다', async () => {
    submitScoreMock
      .mockRejectedValueOnce(new ApiError('expired', 401))
      .mockResolvedValueOnce({success: true, rank: 3, score: 1500, message: ''});

    const {type, press, getToken, resetToken, textOf} = setup();
    getToken.mockResolvedValueOnce('old').mockResolvedValueOnce('new');

    type('재시도왕');
    await press();

    expect(submitScoreMock).toHaveBeenCalledTimes(2);
    expect(submitScoreMock.mock.calls[0][0]).toBe('old');
    expect(submitScoreMock.mock.calls[1][0]).toBe('new');
    // 만료 시 1번 + 성공 후 중복 방지 1번
    expect(resetToken).toHaveBeenCalledTimes(2);
    expect(textOf('submit-done')).toContain('3');
  });

  it('다른 오류는 재시도하지 않고 메시지를 보여준다', async () => {
    submitScoreMock.mockRejectedValue(new ApiError('Stage out of range', 422));
    const {type, press, resetToken, textOf, byId} = setup();

    type('오류왕');
    await press();

    expect(submitScoreMock).toHaveBeenCalledTimes(1);
    expect(resetToken).not.toHaveBeenCalled();
    expect(textOf('submit-error')).toContain('Stage out of range');
    // 버튼은 '다시 시도'로 바뀌고 다시 누를 수 있다
    expect(byId('submit-score-button').props.disabled).toBe(false);
  });

  it('오류 뒤 닉네임을 고쳐서 다시 등록할 수 있다', async () => {
    submitScoreMock.mockResolvedValue({success: true, rank: 9, score: 1500, message: ''});
    const {type, press, queryId, textOf} = setup();

    type('a');
    await press();
    expect(queryId('submit-error').length).toBeGreaterThan(0);

    type('ab');
    await press();

    expect(submitScoreMock).toHaveBeenCalledTimes(1);
    expect(textOf('submit-done')).toContain('9');
  });

  it('전송 중에는 입력과 버튼이 잠긴다', async () => {
    let resolve!: (v: any) => void;
    submitScoreMock.mockReturnValue(new Promise(r => (resolve = r)));

    const {type, byId} = setup();
    type('대기왕');

    await act(async () => {
      byId('submit-score-button').props.onPress();
    });

    expect(byId('nickname-input').props.editable).toBe(false);
    expect(byId('submit-score-button').props.disabled).toBe(true);

    await act(async () => {
      resolve({success: true, rank: 1, score: 1500, message: ''});
    });

    expect(submitScoreMock).toHaveBeenCalledTimes(1);
  });
});
