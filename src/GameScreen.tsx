/*
 * 게임 화면.
 *
 * 렌더링 구조
 *  - JS 스레드: GameEngine.update → 장면을 SkPicture로 기록 → scene(SharedValue)에 넣는다.
 *    React state를 매 프레임 바꾸지 않으므로 리렌더링이 없다.
 *  - UI 스레드: 손에 든 상자(고스트)는 제스처 워클릿이 직접 위치를 바꾼다.
 *    JS 스레드가 바빠도 상자가 손가락에 딱 붙어서 따라온다.
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {
  AppState,
  PixelRatio,
  Platform,
  Pressable,
  Text,
  useColorScheme,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';

import {Canvas, Group, Picture, Skia} from '@shopify/react-native-skia';

import type {SkPicture} from '@shopify/react-native-skia';

import {Gesture, GestureDetector} from 'react-native-gesture-handler';

import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import {scheduleOnRN} from 'react-native-worklets';

import {lockLandscape, unlockOrientation} from 'screen-orientation';

import {
  BELT_END_X,
  GAME_HEIGHT,
  GAME_WIDTH,
  ITEM_SIZE,
} from './game/constants';

import {getUrgency} from './game/game';

import {GameEngine} from './game/GameEngine';

import {t, useLanguage} from './i18n';

import type {DropOutcome} from './game/input';
import {rewindBgm, setBgmUrgency, startBgm, stopBgm} from './bgm';
import {bgmSetting, useSoundSetting} from './soundSettings';
import SoundToggles from './SoundToggles';
import {playCorrectSound, playWrongSound} from './sound';

import {setRenderScale} from './game/render';

import type {GameTheme} from './game/render';

import type {GameResult} from './game/types';

import {styles, themeStyles} from './styles';

import {issueGameSession} from './api/ranking';

import ScoreSubmit from './ScoreSubmit';

type Props = {
  onBack?: () => void;
  /* 시작 라인 (0-based, 기본 라인 1) */
  startStage?: number;
};

type Modal =
  | {type: 'stage'; message: string}
  | {type: 'clear'; result: GameResult}
  | {type: 'gameover'; result: GameResult}
  | null;

function makeEmptyPicture() {
  const recorder = Skia.PictureRecorder();

  recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1));

  return recorder.finishRecordingAsPicture();
}

/* 가벼운 손맛 진동 (iOS Vibration은 길이 조절이 안 되므로 안드로이드만) */
function haptic(kind: 'pick' | 'good' | 'bad' | 'rt') {
  if (Platform.OS !== 'android') {
    return;
  }

  if (kind === 'bad') {
    Vibration.vibrate([0, 35, 50, 35]);
  } else {
    Vibration.vibrate(kind === 'pick' ? 8 : kind === 'rt' ? 20 : 14);
  }
}

const LIFT_SPRING = {damping: 14, stiffness: 320, mass: 0.6};

export default function GameScreen({onBack, startStage = 0}: Props) {
  useLanguage();

  const {width, height} = useWindowDimensions();

  const scheme = useColorScheme();

  const theme: GameTheme = scheme === 'dark' ? 'dark' : 'light';

  const themeRef = useRef(theme);
  themeRef.current = theme;

  const [modal, setModal] = useState<Modal>(null);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);

  // ==========================================================
  // 배경 음악: 새 게임은 처음부터, 일시정지 후에는 이어서
  // ==========================================================

  const bgmEnabled = useSoundSetting(bgmSetting);

  useEffect(() => {
    rewindBgm();
  }, [round]);

  const inPlay = !paused && modal === null;
  const bgmPlaying = inPlay && bgmEnabled;

  useEffect(() => {
    if (!bgmPlaying) {
      return;
    }

    startBgm();

    return stopBgm;
  }, [bgmPlaying]);

  const isPortrait = height > width;

  /* 게임 화면에 있는 동안은 가로로 고정한다 (세로로 들고 있어도 자동 회전). */
  useEffect(() => {
    lockLandscape();

    return () => unlockOrientation();
  }, []);

  /*
   * 회전 애니메이션 중에는 잠깐 세로 크기가 들어오므로 바로 안내 문구를 띄우지 않는다.
   * 회전이 불가능한 경우(iPad 분할 화면 등)에만 잠시 후 "가로로 돌려주세요"를 보여준다.
   */
  const [showRotateHint, setShowRotateHint] = useState(false);

  useEffect(() => {
    if (!isPortrait) {
      setShowRotateHint(false);
      return;
    }

    const timer = setTimeout(() => setShowRotateHint(true), 1000);

    return () => clearTimeout(timer);
  }, [isPortrait]);

  // ==========================================================
  // View transform (게임 좌표 1160×400 → 화면)
  // ==========================================================

  const scale = Math.min(width / GAME_WIDTH, height / GAME_HEIGHT);
  const offsetX = (width - GAME_WIDTH * scale) / 2;
  const offsetY = (height - GAME_HEIGHT * scale) / 2;

  const viewScale = useSharedValue(scale);
  const viewOffsetX = useSharedValue(offsetX);
  const viewOffsetY = useSharedValue(offsetY);

  useEffect(() => {
    setRenderScale(scale * PixelRatio.get());

    viewScale.value = scale;
    viewOffsetX.value = offsetX;
    viewOffsetY.value = offsetY;
  }, [scale, offsetX, offsetY, viewScale, viewOffsetX, viewOffsetY]);

  const viewTransform = useMemo(
    () => [{translateX: offsetX}, {translateY: offsetY}, {scale}],
    [offsetX, offsetY, scale],
  );

  // ==========================================================
  // Shared values
  // ==========================================================

  const emptyPicture = useMemo(makeEmptyPicture, []);

  const scene = useSharedValue<SkPicture>(emptyPicture);
  const ghost = useSharedValue<SkPicture>(emptyPicture);

  const ghostX = useSharedValue(0);
  const ghostY = useSharedValue(0);
  const ghostScale = useSharedValue(1);
  const ghostOpacity = useSharedValue(0);

  /* 손가락 위치 - 상자 좌상단 */
  const grabX = useSharedValue(0);
  const grabY = useSharedValue(0);

  /* true인 동안 워클릿이 고스트를 손가락에 붙여서 움직인다 */
  const following = useSharedValue(false);

  const ghostTransform = useDerivedValue(() => {
    const half = ITEM_SIZE / 2;

    return [
      {translateX: ghostX.value + half},
      {translateY: ghostY.value + half},
      {scale: ghostScale.value},
      {translateX: -half},
      {translateY: -half},
    ];
  });

  // ==========================================================
  // Engine
  // ==========================================================

  const engineRef = useRef<GameEngine | null>(null);

  // ==========================================================
  // Ranking session (게임 시작 시 발급, 점수 제출에 사용)
  // ==========================================================

  const sessionRef = useRef<{token: string; expiresAt: number} | null>(null);
  const sessionPromise = useRef<Promise<string> | null>(null);

  const resetToken = useCallback(() => {
    sessionRef.current = null;
    sessionPromise.current = null;
  }, []);

  const getToken = useCallback(async () => {
    const cur = sessionRef.current;

    if (cur && cur.expiresAt > Date.now()) {
      return cur.token;
    }

    if (!sessionPromise.current) {
      sessionPromise.current = issueGameSession()
        .then(session => {
          sessionRef.current = {
            token: session.access_token,
            /* 만료 10초 전에 갱신 */
            expiresAt: Date.now() + (session.expires_in - 10) * 1000,
          };

          return session.access_token;
        })
        .finally(() => {
          sessionPromise.current = null;
        });
    }

    return sessionPromise.current;
  }, []);

  /* 라운드(다시하기 포함)마다 새 세션을 미리 발급. 실패해도 게임은 그대로 진행 */
  useEffect(() => {
    resetToken();
    getToken().catch(() => {});
  }, [round, getToken, resetToken]);

  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideGhost = useCallback(() => {
    ghostOpacity.value = 0;
    ghost.value = emptyPicture;
  }, [ghost, ghostOpacity, emptyPicture]);

  /* 진행 중인 '제자리로 돌아가기' 애니메이션을 즉시 끝낸다 */
  const flushSettle = useCallback(() => {
    if (settleTimer.current) {
      clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }

    engineRef.current?.endSettle();
  }, []);

  useEffect(() => {
    const engine = new GameEngine({
      onStageClear: message => setModal({type: 'stage', message}),
      onGameClear: result => setModal({type: 'clear', result}),
      onGameOver: result => setModal({type: 'gameover', result}),
      onPauseChange: value => setPaused(value),
    }, startStage);

    engineRef.current = engine;

    following.value = false;
    hideGhost();

    let raf = 0;

    const frame = () => {
      engine.update(Date.now());
      setBgmUrgency(getUrgency(engine.state, BELT_END_X));

      const recorder = Skia.PictureRecorder();

      const canvas = recorder.beginRecording(
        Skia.XYWHRect(0, 0, GAME_WIDTH, GAME_HEIGHT),
      );

      engine.draw(canvas, themeRef.current);

      scene.value = recorder.finishRecordingAsPicture();

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);

      if (settleTimer.current) {
        clearTimeout(settleTimer.current);
        settleTimer.current = null;
      }

      engineRef.current = null;
    };
  }, [round, scene, following, hideGhost, startStage]);

  /* 앱이 백그라운드로 가면 일시정지 (웹의 visibilitychange) */
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next !== 'active') {
        following.value = false;
        hideGhost();
        engineRef.current?.pause();
      }
    });

    return () => sub.remove();
  }, [following, hideGhost]);

  // ==========================================================
  // Pointer handlers (JS 스레드, 게임 좌표)
  // ==========================================================

  const handleDown = useCallback(
    (mx: number, my: number) => {
      const engine = engineRef.current;

      if (!engine) {
        return;
      }

      flushSettle();

      const result = engine.pointerDown(mx, my);

      if (result.type === 'rt') {
        haptic('rt');
        return;
      }

      if (result.type !== 'pick') {
        return;
      }

      const item = result.item;

      ghost.value = engine.recordGhost(item, themeRef.current);

      grabX.value = engine.state.dragOffsetX;
      grabY.value = engine.state.dragOffsetY;

      ghostX.value = item.x;
      ghostY.value = item.y;
      ghostOpacity.value = 1;

      ghostScale.value = 1;
      ghostScale.value = withSpring(1.1, LIFT_SPRING);

      following.value = true;

      haptic('pick');
    },
    [flushSettle, ghost, grabX, grabY, ghostX, ghostY, ghostOpacity, ghostScale, following],
  );

  const handleMove = useCallback((mx: number, my: number) => {
    engineRef.current?.pointerMove(mx, my);
  }, []);

  const animateOutcome = useCallback(
    (outcome: DropOutcome) => {
      const engine = engineRef.current;

      switch (outcome.type) {
        case 'none':
          return;

        case 'merge':
          /* 합쳐진 묶음이 장면에서 톡 튀어 오른다 */
          hideGhost();
          haptic('good');
          return;

        case 'zone': {
          /* RT 안으로 쏙 빨려 들어간다 */
          const zone = outcome.zone;

          const ease = {duration: 170, easing: Easing.in(Easing.quad)};

          ghostX.value = withTiming(zone.x + zone.w / 2 - ITEM_SIZE / 2, ease);
          ghostY.value = withTiming(zone.y + zone.h / 2 - ITEM_SIZE / 2, ease);
          ghostScale.value = withTiming(0.3, ease);
          ghostOpacity.value = withTiming(0, {duration: 190});

          haptic(outcome.correct ? 'good' : 'bad');

          /* 웹과 같은 효과음 */
          if (outcome.correct) {
            playCorrectSound();
          } else {
            playWrongSound();
          }

          setTimeout(() => {
            if (!following.value) {
              ghost.value = emptyPicture;
            }
          }, 220);

          return;
        }

        case 'place':
        case 'revert': {
          const revert = outcome.type === 'revert';

          const duration = revert ? 260 : 120;

          const ease = {
            duration,
            easing: revert ? Easing.out(Easing.back(1.4)) : Easing.out(Easing.cubic),
          };

          ghostX.value = withTiming(outcome.x, ease);
          ghostY.value = withTiming(outcome.y, ease);
          ghostScale.value = withTiming(1, {duration});

          settleTimer.current = setTimeout(() => {
            settleTimer.current = null;

            engine?.endSettle();

            /* 장면에 상자가 다시 그려진 다음 프레임에 고스트를 치운다 (깜빡임 방지) */
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                if (!following.value) {
                  hideGhost();
                }
              }),
            );
          }, duration);

          return;
        }
      }
    },
    [hideGhost, ghostX, ghostY, ghostScale, ghostOpacity, ghost, following, emptyPicture],
  );

  const handleUp = useCallback(
    (mx: number, my: number) => {
      const engine = engineRef.current;

      following.value = false;

      if (!engine) {
        return;
      }

      animateOutcome(engine.pointerUp(mx, my));
    },
    [animateOutcome, following],
  );

  // ==========================================================
  // Gesture (UI 스레드 워클릿)
  // ==========================================================

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .maxPointers(1)
        .shouldCancelWhenOutside(false)

        .onBegin(e => {
          const gx = (e.x - viewOffsetX.value) / viewScale.value;
          const gy = (e.y - viewOffsetY.value) / viewScale.value;

          scheduleOnRN(handleDown, gx, gy);
        })

        .onUpdate(e => {
          const gx = (e.x - viewOffsetX.value) / viewScale.value;
          const gy = (e.y - viewOffsetY.value) / viewScale.value;

          if (following.value) {
            ghostX.value = gx - grabX.value;
            ghostY.value = gy - grabY.value;
          }

          scheduleOnRN(handleMove, gx, gy);
        })

        .onFinalize(e => {
          const gx = (e.x - viewOffsetX.value) / viewScale.value;
          const gy = (e.y - viewOffsetY.value) / viewScale.value;

          scheduleOnRN(handleUp, gx, gy);
        }),
    [
      handleDown,
      handleMove,
      handleUp,
      viewOffsetX,
      viewOffsetY,
      viewScale,
      following,
      ghostX,
      ghostY,
      grabX,
      grabY,
    ],
  );

  // ==========================================================
  // Controls
  // ==========================================================

  const restart = () => {
    setModal(null);
    setPaused(false);
    setRound(r => r + 1);
  };

  const nextStage = () => {
    setModal(null);
    engineRef.current?.nextStage();
  };

  const resume = () => {
    engineRef.current?.resume();
  };

  const colors = themeStyles[theme];

  // ==========================================================
  // Render
  // ==========================================================

  if (isPortrait && !showRotateHint) {
    return <View style={[styles.root, colors.root]} />;
  }

  if (isPortrait) {
    return (
      <View style={[styles.root, styles.center, colors.root]}>
        <Text style={styles.rotateIcon}>📱</Text>
        <Text style={[styles.rotateText, colors.text]}>{t('rotateToPlay')}</Text>

        {onBack && (
          <Pressable style={styles.secondaryButton} onPress={onBack}>
            <Text style={styles.secondaryButtonText}>{t('home')}</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.root, colors.root]}>
      <GestureDetector gesture={gesture}>
        <Canvas style={styles.canvas}>
          <Group transform={viewTransform}>
            <Picture picture={scene} />

            <Group transform={ghostTransform} opacity={ghostOpacity}>
              <Picture picture={ghost} />
            </Group>
          </Group>
        </Canvas>
      </GestureDetector>

      {/* 소리 켜기/끄기: 창고 제목 위 빈 모서리 (일시정지 때는 그만하기 버튼 자리) */}
      {inPlay && (
        <View
          style={[
            styles.soundToggles,
            {
              top: Math.max(4, offsetY + 30 * scale - 36),
              right: offsetX + 20 * scale,
            },
          ]}>
          <SoundToggles
            color={colors.text.color}
            chipColor={colors.soundChip.backgroundColor}
          />
        </View>
      )}

      {/* 일시정지 */}
      {paused && modal === null && (
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(120)}
          style={styles.backdrop}>
          <Pressable style={styles.backdropPress} onPress={resume}>
            <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.center}>
              <Text style={styles.resumeIcon}>▶</Text>
              <Text style={styles.resumeText}>{t('resume')}</Text>
              <Text style={styles.resumeHint}>{t('clickAnywhereToResume')}</Text>
            </Animated.View>
          </Pressable>

          {onBack && (
            <Pressable style={styles.exitButton} onPress={onBack} hitSlop={10}>
              <Text style={styles.exitButtonText}>{t('exit')}</Text>
            </Pressable>
          )}
        </Animated.View>
      )}

      {/* 스테이지 클리어 / 게임 오버 / 게임 클리어 */}
      {modal !== null && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.backdrop}>
          <Animated.View
            entering={ZoomIn.springify().damping(13)}
            style={[styles.center, styles.modalBody]}>
            {modal.type === 'stage' && (
              <>
                <Text style={[styles.modalTitle, styles.good]}>{modal.message}</Text>

                <Pressable
                  style={({pressed}) => [styles.primaryButton, pressed && styles.pressed]}
                  onPress={nextStage}>
                  <Text style={styles.primaryButtonText}>▶ {t('nextStage')}</Text>
                </Pressable>
              </>
            )}

            {(modal.type === 'gameover' || modal.type === 'clear') && (
              <>
                <Text
                  style={[
                    styles.modalTitle,
                    modal.type === 'clear' ? styles.good : styles.bad,
                  ]}>
                  {t(modal.type === 'clear' ? 'gameClear' : 'gameOver')}
                </Text>

                {modal.type === 'clear' && (
                  <Text style={styles.modalMessage}>{t('allStagesCleared')}</Text>
                )}

                <View style={styles.resultRow}>
                  <Result label={t('performance')} value={String(modal.result.score)} />
                  <Result label={t('line')} value={String(modal.result.stage)} />
                  <Result label={t('accuracy')} value={`${modal.result.accuracy}%`} />
                </View>

                <ScoreSubmit
                  result={modal.result}
                  getToken={getToken}
                  resetToken={resetToken}
                />

                <View style={styles.buttonRow}>
                  <Pressable
                    style={({pressed}) => [styles.primaryButton, pressed && styles.pressed]}
                    onPress={restart}>
                    <Text style={styles.primaryButtonText}>▶ {t('restart')}</Text>
                  </Pressable>

                  {onBack && (
                    <Pressable
                      style={({pressed}) => [styles.secondaryButton, pressed && styles.pressed]}
                      onPress={onBack}>
                      <Text style={styles.secondaryButtonText}>{t('home')}</Text>
                    </Pressable>
                  )}
                </View>
              </>
            )}
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

function Result({label, value}: {label: string; value: string}) {
  return (
    <View style={styles.resultItem}>
      <Text style={styles.resultLabel}>{label}</Text>
      <Text style={styles.resultValue}>{value}</Text>
    </View>
  );
}
