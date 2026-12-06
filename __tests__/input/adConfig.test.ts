/*
 * AdMob 배너 ID 선택 규칙.
 * (@env 값은 babel 이 빌드 때 박아 넣으므로 선택 로직만 따로 확인한다)
 */

import {pickBannerId} from '../../src/config';

const ids = {iosId: 'real-ios', androidId: 'real-android'};

describe('pickBannerId', () => {
  it('테스트 모드면 OS 와 관계없이 테스트 광고', () => {
    expect(pickBannerId({test: true, os: 'ios', ...ids})).toBe('test-banner');
    expect(pickBannerId({test: true, os: 'android', ...ids})).toBe('test-banner');
  });

  it('실제 광고면 OS 별 ID', () => {
    expect(pickBannerId({test: false, os: 'ios', ...ids})).toBe('real-ios');
    expect(pickBannerId({test: false, os: 'android', ...ids})).toBe('real-android');
  });

  it('실제 ID 가 비어 있으면 테스트 광고로 대체', () => {
    expect(pickBannerId({test: false, os: 'ios', iosId: ''})).toBe('test-banner');
    expect(pickBannerId({test: false, os: 'android'})).toBe('test-banner');
  });
});
