import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';

import Rankings, {formatAccuracy, formatStage} from '../../src/Rankings';
import {fetchLeaderboard} from '../../src/api/ranking';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));

jest.mock('../../src/api/ranking', () => {
  const actual = jest.requireActual('../../src/api/ranking');
  return {...actual, fetchLeaderboard: jest.fn()};
});

const fetchMock = fetchLeaderboard as jest.MockedFunction<typeof fetchLeaderboard>;

describe('formatStage / formatAccuracy', () => {
  it('값이 없으면 -', () => {
    expect(formatStage(null)).toBe('-');
    expect(formatStage(undefined)).toBe('-');
    expect(formatAccuracy(null)).toBe('-');
    expect(formatAccuracy(undefined)).toBe('-');
    expect(formatAccuracy(NaN)).toBe('-');
  });

  it('라인은 숫자 그대로', () => {
    expect(formatStage(1)).toBe('1');
    expect(formatStage(5)).toBe('5');
  });

  it('정확도는 소수 첫째 자리 %', () => {
    expect(formatAccuracy(100)).toBe('100%');
    expect(formatAccuracy(87.5)).toBe('87.5%');
    expect(formatAccuracy(66.666)).toBe('66.7%');
    expect(formatAccuracy(0)).toBe('0%');
  });
});

describe('Rankings', () => {
  it('성과 다음에 라인, 정확도를 보여준다', async () => {
    fetchMock.mockResolvedValue({
      game_id: 'parcel-sorter',
      total: 2,
      items: [
        {rank: 1, nickname: '택배왕', score: 3000, duration_ms: 125000, stage: 5, accuracy: 95.5},
        {rank: 2, nickname: '옛날기록', score: 1000, duration_ms: 60000},
      ],
    });

    let root!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      root = ReactTestRenderer.create(<Rankings />);
    });

    const text = (id: string) =>
      [].concat(root.root.findByProps({testID: id}).props.children).join('');

    expect(text('stage-1')).toBe('5');
    expect(text('accuracy-1')).toBe('95.5%');
    expect(text('stage-2')).toBe('-');
    expect(text('accuracy-2')).toBe('-');

    // 머리글 순서: … 성과 → 라인 → 정확도
    const labels = root.root
      .findAllByType(Text)
      .map(n => [].concat(n.props.children).join(''));
    const iScore = labels.indexOf('성과');
    expect(iScore).toBeGreaterThan(-1);
    expect(labels[iScore + 1]).toBe('라인');
    expect(labels[iScore + 2]).toBe('정확도');

    act(() => root.unmount());
  });
});
