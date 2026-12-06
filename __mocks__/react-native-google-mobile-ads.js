/* jest 용 AdMob 모의 모듈 (네이티브 모듈 없이 렌더링) */
const React = require('react');
const {View} = require('react-native');

module.exports = {
  TestIds: {
    BANNER: 'test-banner',
    INTERSTITIAL: 'test-interstitial',
    REWARDED: 'test-rewarded',
  },
  BannerAdSize: {
    BANNER: 'BANNER',
    LARGE_BANNER: 'LARGE_BANNER',
    MEDIUM_RECTANGLE: 'MEDIUM_RECTANGLE',
    FULL_BANNER: 'FULL_BANNER',
    LEADERBOARD: 'LEADERBOARD',
    ANCHORED_ADAPTIVE_BANNER: 'ANCHORED_ADAPTIVE_BANNER',
  },
  BannerAd: props => React.createElement(View, {testID: 'banner-ad', ...props}),
  default: () => ({initialize: () => Promise.resolve([])}),
};
