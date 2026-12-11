/* 배경 음악 / 효과음 켜기·끄기 버튼 (웹 components/SoundToggles.tsx 와 같은 모양) */

import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import {t} from './i18n';
import {
  bgmSetting,
  sfxSetting,
  useSoundSetting,
  type SoundSetting,
} from './soundSettings';

type Props = {
  color: string;
  /* 주면 글자 없이 이 색의 동그란 버튼으로 그린다 (게임 화면) */
  chipColor?: string;
};

export default function SoundToggles(props: Props) {
  return (
    <View style={[styles.row, props.chipColor ? styles.chipRow : null]}>
      <Toggle
        {...props}
        setting={bgmSetting}
        icon={<MusicShape color={props.color} />}
        onLabel={t('musicOn')}
        offLabel={t('musicOff')}
      />
      <Toggle
        {...props}
        setting={sfxSetting}
        icon={<SpeakerShape color={props.color} />}
        onLabel={t('sfxOn')}
        offLabel={t('sfxOff')}
      />
    </View>
  );
}

function Toggle({
  setting,
  icon,
  onLabel,
  offLabel,
  color,
  chipColor,
}: Props & {
  setting: SoundSetting;
  icon: React.ReactNode;
  onLabel: string;
  offLabel: string;
}) {
  const on = useSoundSetting(setting);
  const label = on ? offLabel : onLabel;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={chipColor ? 5 : 4}
      style={({pressed}) => [
        chipColor ? styles.chip : styles.labeled,
        chipColor ? {backgroundColor: chipColor} : null,
        pressed && styles.pressed,
      ]}
      onPress={() => setting.setEnabled(!on)}>
      <View style={styles.icon} pointerEvents="none">
        {icon}
        {/* 꺼져 있으면 빨간 사선 */}
        {!on && <View style={styles.slash} />}
      </View>
      {!chipColor && <Text style={[styles.label, {color}]}>{label}</Text>}
    </Pressable>
  );
}

function MusicShape({color}: {color: string}) {
  const tint = {backgroundColor: color};

  return (
    <>
      <View style={[styles.beam, tint]} />
      <View style={[styles.stem, styles.leftStem, tint]} />
      <View style={[styles.stem, styles.rightStem, tint]} />
      <View style={[styles.head, styles.leftHead, tint]} />
      <View style={[styles.head, styles.rightHead, tint]} />
    </>
  );
}

function SpeakerShape({color}: {color: string}) {
  return (
    <>
      <View style={[styles.speakerBox, {backgroundColor: color}]} />
      <View style={[styles.speakerCone, {borderRightColor: color}]} />
      <View style={[styles.wave, styles.smallWave, {borderRightColor: color}]} />
      <View style={[styles.wave, styles.bigWave, {borderRightColor: color}]} />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  chipRow: {flexWrap: 'nowrap', gap: 10},

  chip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labeled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pressed: {opacity: 0.6},
  label: {fontSize: 16, fontWeight: '600'},

  icon: {width: 24, height: 24},
  slash: {
    position: 'absolute',
    left: -1,
    top: 10.5,
    width: 26,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#dc2626',
    transform: [{rotate: '45deg'}],
  },

  beam: {position: 'absolute', left: 7, top: 4, width: 13.5, height: 4},
  stem: {position: 'absolute', top: 4, width: 2.5, height: 13.5},
  leftStem: {left: 7},
  rightStem: {left: 18},
  head: {position: 'absolute', width: 7, height: 6, borderRadius: 3},
  leftHead: {left: 2.5, top: 15},
  rightHead: {left: 13.5, top: 14.5},

  speakerBox: {position: 'absolute', left: 2, top: 8.5, width: 6, height: 7},
  /* 테두리로 만든 왼쪽을 향한 삼각형 */
  speakerCone: {
    position: 'absolute',
    left: 3,
    top: 3,
    width: 0,
    height: 0,
    borderTopWidth: 9,
    borderBottomWidth: 9,
    borderRightWidth: 10,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  wave: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  smallWave: {left: 7.5, top: 7, width: 10, height: 10, borderRadius: 5},
  bigWave: {left: 5.5, top: 4, width: 16, height: 16, borderRadius: 8},
});
