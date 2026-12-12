/* 소리 켜기/끄기 설정. 기기에 저장하고, 바뀌면 구독자에게 알린다. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';

function createSoundSetting(storageKey: string) {
  const listeners = new Set<() => void>();
  let enabled = true;

  const update = (value: boolean) => {
    enabled = value;
    listeners.forEach(listener => listener());
  };

  return {
    isEnabled: () => enabled,

    setEnabled(value: boolean) {
      update(value);

      AsyncStorage.setItem(storageKey, value ? 'on' : 'off').catch(() => {
        // 저장 실패해도 이번 실행에서는 바뀐 설정을 쓴다
      });
    },

    async load() {
      try {
        const saved = await AsyncStorage.getItem(storageKey);

        if (saved !== null) {
          update(saved !== 'off');
        }
      } catch {
        // 저장소를 못 읽으면 켜진 상태 그대로
      }
    },

    subscribe(listener: () => void) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type SoundSetting = ReturnType<typeof createSoundSetting>;

export const bgmSetting = createSoundSetting('bgm');
export const sfxSetting = createSoundSetting('sfx');

/* 앱 시작 시 한 번: 저장된 설정을 불러온다 */
export function loadSoundSettings() {
  return Promise.all([bgmSetting.load(), sfxSetting.load()]);
}

/* 컴포넌트에서 호출하면 설정이 바뀔 때 다시 그려진다 */
export function useSoundSetting(setting: SoundSetting) {
  return useSyncExternalStore(
    setting.subscribe,
    setting.isEnabled,
    setting.isEnabled,
  );
}
