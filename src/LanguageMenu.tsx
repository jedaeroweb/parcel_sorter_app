/*
 * 사이드 메뉴의 언어 선택.
 * "🌐 언어" 를 누르면 펼쳐지고, 고른 언어는 바로 적용되고 저장된다.
 * 고른 적이 없으면 기기 언어를 따른다 (메뉴에는 따로 표시하지 않는다).
 */

import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {
  LANGUAGES,
  LANGUAGE_FLAGS,
  LANGUAGE_NAMES,
  setLanguagePreference,
  t,
  useLanguage,
} from './i18n';

export default function LanguageMenu() {
  const language = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable
        testID="language-menu-toggle"
        style={({pressed}) => [styles.menuItem, pressed && styles.menuItemPressed]}
        onPress={() => setOpen(v => !v)}>
        <Text style={styles.menuItemIcon}>🌐</Text>

        <Text style={styles.menuItemText}>{t('language')}</Text>

        <Text style={styles.current} numberOfLines={1}>
          {LANGUAGE_FLAGS[language]} {open ? '▴' : '▾'}
        </Text>
      </Pressable>

      {open &&
        LANGUAGES.map(option => {
          const selected = option === language;

          return (
            <Pressable
              key={option}
              testID={`language-option-${option}`}
              accessibilityRole="radio"
              accessibilityState={{selected}}
              style={({pressed}) => [styles.option, pressed && styles.menuItemPressed]}
              onPress={() => setLanguagePreference(option)}>
              <Text style={styles.flag}>{LANGUAGE_FLAGS[option]}</Text>

              <Text style={[styles.optionText, selected && styles.optionSelected]}>
                {LANGUAGE_NAMES[option]}
              </Text>

              {selected && <Text style={styles.check}>✓</Text>}
            </Pressable>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  menuItem: {
    height: 64,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },

  menuItemPressed: {
    backgroundColor: '#f2f2f2',
  },

  menuItemIcon: {
    width: 40,
    fontSize: 22,
  },

  menuItemText: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },

  current: {
    fontSize: 16,
    color: '#888',
  },

  option: {
    height: 44,
    paddingLeft: 60,
    paddingRight: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },

  flag: {
    width: 32,
    fontSize: 20,
  },

  optionText: {
    flex: 1,
    fontSize: 16,
    color: '#555',
  },

  optionSelected: {
    color: '#111',
    fontWeight: '700',
  },

  check: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0284c7',
  },
});
