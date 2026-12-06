declare module '@env' {
  export const APP_ENV: string | undefined;

  /* 'true' 면 구글 테스트 광고 ID 사용 */
  export const ADMOB_TEST: string | undefined;
  export const ADMOB_IOS_BANNER_ID: string | undefined;
  export const ADMOB_ANDROID_BANNER_ID: string | undefined;
}
