/*
 * 효과음 (웹 parcel_sorter_web/src/sound.ts 와 같은 소리)
 *
 * 웹처럼 파일 없이 Web Audio API 로 실시간 합성한다.
 * react-native-audio-api 가 같은 API 를 네이티브로 제공한다.
 *
 * 앱 전용:
 *  - iOS 는 'ambient' 세션: 무음 스위치를 따르고, 듣던 음악을 끊지 않는다.
 *  - 앱이 백그라운드로 가면 오디오 출력을 멈춘다 (다음 소리 때 다시 켬).
 *  - 소리가 실패해도 게임은 계속되도록 오류는 삼킨다.
 */

import {AppState} from 'react-native';
import {AudioContext, AudioManager} from 'react-native-audio-api';

import {sfxSetting} from './soundSettings';

let audioCtx: AudioContext | null = null;

export function getContext(): AudioContext {
  if (!audioCtx) {
    AudioManager.setSystemOptions({
      ios: {category: 'ambient', options: ['mixWithOthers']},
    });

    audioCtx = new AudioContext();

    AppState.addEventListener('change', next => {
      if (next !== 'active' && audioCtx?.state === 'running') {
        audioCtx.suspend().catch(() => {});
      }
    });
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

function safePlay(play: (ctx: AudioContext) => void) {
  if (!sfxSetting.isEnabled()) {
    return;
  }

  try {
    play(getContext());
  } catch (err) {
    console.warn('sound failed', err);
  }
}

/* RT 에 맞게 넣었을 때: 띵-동 */
export function playCorrectSound() {
  safePlay(ctx => {
    [
      {f: 880, t: 0},
      {f: 1175, t: 0.12},
    ].forEach(({f, t}) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.value = f;

      osc.connect(gain);
      gain.connect(ctx.destination);

      gain.gain.setValueAtTime(0.18, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.25);

      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.25);
    });
  });
}

/* RT 에 잘못 넣었을 때: 삐- */
export function playWrongSound() {
  safePlay(ctx => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.value = 180;

    osc.connect(gain);
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.35);
  });
}
