module.exports = {
  presets: ['module:@react-native/babel-preset'],

  plugins: [
    [
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: '.env',
        safe: false,
        allowUndefined: true,
      },
    ],

    // worklets 플러그인은 항상 마지막
    'react-native-worklets/plugin',
  ],
};
