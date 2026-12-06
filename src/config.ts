/*
 * 앱 설정.
 *  - APP_ENV 는 프로젝트 루트의 .env 에서 읽는다 (development | production).
 *  - .env 를 바꾼 뒤에는 Metro 캐시를 지워야 반영된다: npx react-native start --reset-cache
 */

import {Platform} from 'react-native';
import {
  ADMOB_ANDROID_BANNER_ID,
  ADMOB_IOS_BANNER_ID,
  ADMOB_TEST as ADMOB_TEST_ENV,
  APP_ENV,
} from '@env';
import {TestIds} from 'react-native-google-mobile-ads';

export type AppEnv = 'development' | 'production';

export type GamePlatform = 'web' | 'android' | 'ios';

export const appEnv: AppEnv =
  APP_ENV === 'production' ? 'production' : 'development';

const API_BASE_URLS: Record<AppEnv, string> = {
  /* 안드로이드 에뮬레이터에서 호스트 PC의 localhost 는 10.0.2.2 이다 */
  development:
    Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000',
  production: 'https://ranking-api.jedaeroweb.co.kr',
};

export const config = {
  env: appEnv,

  apiBaseUrl: API_BASE_URLS[appEnv],

  /* 랭킹 서버에 등록된 게임 ID */
  gameId: 'parcel-sorter',

  /* 'web' | 'android' | 'ios' - 기본값은 현재 실행 중인 OS */
  platform: (Platform.OS === 'ios' ? 'ios' : 'android') as GamePlatform,

  /* 세션 발급 시 보내는 게임 버전 */
  version: '1.0.0',

  /* 순위표에 가져올 개수 (1~100) */
  leaderboardLimit: 50,

  /* 요청 타임아웃(ms) */
  requestTimeoutMs: 8000,
};

/*
 * AdMob 배너.
 *  - .env 의 ADMOB_TEST=true 면 구글 테스트 광고를 쓴다.
 *  - 실제 광고 단위 ID 가 비어 있어도 테스트 광고로 대체한다.
 */
export function pickBannerId(opts: {
  test: boolean;
  os: string;
  iosId?: string;
  androidId?: string;
}) {
  const realId = opts.os === 'ios' ? opts.iosId : opts.androidId;

  return opts.test || !realId ? TestIds.BANNER : realId;
}

export const ADMOB_TEST = ADMOB_TEST_ENV === 'true';

export const ADMOB_BANNER_ID = pickBannerId({
  test: ADMOB_TEST,
  os: Platform.OS,
  iosId: ADMOB_IOS_BANNER_ID,
  androidId: ADMOB_ANDROID_BANNER_ID,
});
