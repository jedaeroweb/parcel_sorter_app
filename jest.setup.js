/*
 * 테스트는 기기 언어와 관계없이 한국어로 돌린다.
 * (언어별 동작은 __tests__/i18n 에서 따로 확인)
 */
const {setLanguagePreference} = require('./src/i18n');

setLanguagePreference('ko', {persist: false});
