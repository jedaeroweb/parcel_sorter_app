import React, {useState, useRef, useEffect} from 'react';
import {
  Dimensions,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  ScrollView,
} from 'react-native-gesture-handler';

import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {BannerAd, BannerAdSize} from 'react-native-google-mobile-ads';

import {ADMOB_BANNER_ID} from './src/config';
import {prepareBgm} from './src/bgm';
import GameScreen from './src/GameScreen';
import {STAGES} from './src/game/stages';
import {loadLanguagePreference, t, useLanguage} from './src/i18n';
import LanguageMenu from './src/LanguageMenu';
import Introduction from './src/Instruction';
import Rankings from './src/Rankings';
import {bgmSetting, loadSoundSettings} from './src/soundSettings';
import SoundToggles from './src/SoundToggles';
// ============================================================
// Constants
// ============================================================

const {width: SCREEN_WIDTH} = Dimensions.get('window');

const MENU_WIDTH = Math.min(300, SCREEN_WIDTH * 0.8);



type Screen =
  | 'start' | 'game'
  | 'introduction'
  | 'rankings';

// ============================================================
// StartScreen
// ============================================================


export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {

  const insets = useSafeAreaInsets();

  // 언어가 바뀌면 화면 전체를 다시 그린다
  useLanguage();

  // 메뉴에서 골라 둔 언어가 있으면 불러온다 (없으면 기기 언어)
  useEffect(() => {
    loadLanguagePreference();
    // 음악을 꺼 두었으면 켤 때 만든다
    loadSoundSettings().then(() => {
      if (bgmSetting.isEnabled()) {
        prepareBgm();
      }
    });
  }, []);


  // ----------------------------------------------------------
  // Menu state
  //
  // 0        = fully open
  // MENU_WIDTH = fully closed
  // ----------------------------------------------------------


  const [screen, setScreen] = useState<Screen>('start');

  // 시작 라인 (0-based, 기본 라인 1)
  const [startStage, setStartStage] = useState(0);
  const translateX = useSharedValue(MENU_WIDTH);

  const [menuOpen, setMenuOpen] = React.useState(false);


  // ==========================================================
  // Open / Close
  // ==========================================================

  const openMenu = () => {
    setMenuOpen(true);

    translateX.value = withSpring(0, {
      damping: 22,
      stiffness: 220,
    });
  };

  const closeMenu = () => {
    translateX.value = withSpring(MENU_WIDTH, {
      damping: 22,
      stiffness: 220,
    });

    setMenuOpen(false);
  };


  // ==========================================================
  // Hamburger button
  // ==========================================================

  const toggleMenu = () => {
    if (menuOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };


  // ==========================================================
  // Menu gesture
  //
  // 오른쪽 메뉴를 손가락으로 밀어서 열고 닫는다.
  // ==========================================================

  const startX = useSharedValue(0);

  const menuGesture = Gesture.Pan()

    // 가로로 밀 때만 메뉴를 움직인다 (세로는 메뉴 목록 스크롤)
    .activeOffsetX([-10, 10])
    .failOffsetY([-10, 10])

    .onBegin(() => {
      startX.value = translateX.value;
    })

    .onUpdate(event => {

      const nextX =
        startX.value + event.translationX;

      // 0 ~ MENU_WIDTH 사이로 제한
      translateX.value = Math.max(
        0,
        Math.min(MENU_WIDTH, nextX),
      );
    })

    .onEnd(event => {

      const currentX = translateX.value;

      // 빠르게 왼쪽으로 밀면 닫기
      if (event.velocityX < -500) {

        translateX.value = withSpring(
          MENU_WIDTH,
          {
            damping: 22,
            stiffness: 220,
          },
        );

        runOnJS(setMenuOpen)(false);

        return;
      }


      // 빠르게 오른쪽으로 밀면 열기
      if (event.velocityX > 500) {

        translateX.value = withSpring(
          0,
          {
            damping: 22,
            stiffness: 220,
          },
        );

        runOnJS(setMenuOpen)(true);

        return;
      }


      // 절반 이상 열렸으면 열림
      if (currentX < MENU_WIDTH / 2) {

        translateX.value = withSpring(
          0,
          {
            damping: 22,
            stiffness: 220,
          },
        );

        runOnJS(setMenuOpen)(true);

      } else {

        translateX.value = withSpring(
          MENU_WIDTH,
          {
            damping: 22,
            stiffness: 220,
          },
        );

        runOnJS(setMenuOpen)(false);
      }
    });


  // ==========================================================
  // Menu animated style
  // ==========================================================

  const menuAnimatedStyle =
    useAnimatedStyle(() => {

      return {
        transform: [
          {
            translateX: translateX.value,
          },
        ],
        // 닫힌 상태에서 그림자가 화면 오른쪽 가장자리에 비치지 않도록
        // 열린 정도에 비례해 그림자를 흐리게 한다.
        shadowOpacity: 0.25 * (1 - translateX.value / MENU_WIDTH),
      };

    });


  // ==========================================================
  // Overlay animated style
  // ==========================================================

  const overlayAnimatedStyle =
    useAnimatedStyle(() => {

      // 메뉴가 닫혀 있을 때 0
      //
      // 메뉴가 열릴수록 0.35
      const progress =
        1 - translateX.value / MENU_WIDTH;

      return {
        opacity: progress * 0.35,
      };

    });

  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <View style={styles.container}>

        {/* ======================================================
            Current Screen
        ======================================================= */}

        {screen === 'game' && (
          <View style={styles.screen}>
            <GameScreen
              startStage={startStage}
              onBack={() => {
                setScreen('start');
              }}
            />
          </View>
        )}

        {screen === 'rankings' && (
          <View style={styles.screen}>
            <Rankings
              onBack={() => {
                setScreen('start');
              }}
            />
          </View>
        )}

        {screen === 'introduction' && (
          <View style={styles.screen}>
            <Introduction
              onBack={() => {
                setScreen('start');
              }}
            />
          </View>
        )}

        {screen === 'start' && (
          <View style={styles.screen}>
            <View style={styles.main}>

              <View style={styles.titleContainer}>

                <Text style={styles.title}>
                  {t('appTitle')}
                </Text>

                <Text style={styles.subtitle}>
                  {t('appSubtitle')}
                </Text>

                <View style={styles.lineSelect}>
                  <Text style={styles.lineSelectLabel}>
                    {t('line')}
                  </Text>

                  <View
                    style={styles.lineButtons}
                    accessibilityRole="radiogroup"
                    accessibilityLabel={t('line')}>
                    {STAGES.map((_, index) => {
                      const selected = startStage === index;

                      return (
                        <Pressable
                          key={index}
                          accessibilityRole="radio"
                          accessibilityState={{checked: selected}}
                          accessibilityLabel={`${t('line')} ${index + 1}`}
                          hitSlop={4}
                          style={({pressed}) => [
                            styles.lineButton,
                            selected && styles.lineButtonSelected,
                            pressed && styles.startButtonPressed,
                          ]}
                          onPress={() => setStartStage(index)}>
                          <Text
                            style={[
                              styles.lineButtonText,
                              selected && styles.lineButtonTextSelected,
                            ]}>
                            {index + 1}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  style={({pressed}) => [
                    styles.startButton,
                    pressed && styles.startButtonPressed,
                  ]}
                  onPress={() => {
                    closeMenu();
                    setScreen('game');
                  }}>

                  <Text style={styles.startButtonText}>
                    {t('startGame')}
                  </Text>

                </Pressable>

                <View style={styles.soundToggles}>
                  <SoundToggles color="#222" />
                </View>

              </View>

            </View>

            {/* AdMob Banner */}
            <View style={[styles.adContainer, {paddingBottom: insets.bottom}]}>
              <BannerAd
                unitId={ADMOB_BANNER_ID}
                size={BannerAdSize.BANNER}
              />
            </View>

          </View>
        )}


        {/* ======================================================
            Hamburger
            게임/소개/순위 화면에서도 항상 표시
        ======================================================= */}
{screen !== 'game' && (
        <Pressable
          style={[
            styles.menuButton,
            {top: 12 + insets.top, right: 16 + insets.right},
          ]}
          onPress={toggleMenu}
          hitSlop={10}>

          <View style={styles.hamburgerLine} />
          <View style={styles.hamburgerLine} />
          <View style={styles.hamburgerLine} />

        </Pressable>
)}

        {/* ======================================================
            Overlay
            메뉴가 열렸을 때 뒤쪽 화면을 어둡게 한다.
        ======================================================= */}

{screen !== 'game' && menuOpen && (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeMenu}>

            <Animated.View
              pointerEvents="none"
              style={[
                styles.overlay,
                overlayAnimatedStyle,
              ]}
            />

          </Pressable>
        )}


        {/* ======================================================
            Sliding Menu
        ======================================================= */}
{screen !== 'game' && (
        <GestureDetector gesture={menuGesture}>

          <Animated.View
            style={[
              styles.sideMenu,
              {
                width: MENU_WIDTH,
              },
              menuAnimatedStyle,
            ]}>

            {/* --------------------------------------------------
                Header
            --------------------------------------------------- */}

            <View
              style={[
                styles.menuHeader,
                {height: 72 + insets.top, paddingTop: insets.top},
              ]}>

              <Text style={styles.menuTitle}>
                {t('menu')}
              </Text>

              <Pressable
                style={styles.closeButton}
                onPress={closeMenu}>

                <Text style={styles.closeText}>
                  ×
                </Text>

              </Pressable>

            </View>


            <ScrollView
              style={styles.menuBody}
              contentContainerStyle={{paddingBottom: 16 + insets.bottom}}>

            {/* --------------------------------------------------
                Ranking
            --------------------------------------------------- */}

            <Pressable
              style={({pressed}) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
              onPress={() => {
                closeMenu();
                setScreen('rankings');
              }}>

              <Text style={styles.menuItemIcon}>
                🏆
              </Text>

              <Text style={styles.menuItemText}>
                {t('rankings')}
              </Text>

            </Pressable>


            {/* --------------------------------------------------
                About
            --------------------------------------------------- */}

            <Pressable
              style={({pressed}) => [
                styles.menuItem,
                pressed && styles.menuItemPressed,
              ]}
              onPress={() => {
                closeMenu();
                setScreen('introduction');
              }}>

              <Text style={styles.menuItemIcon}>
                ℹ️
              </Text>

              <Text style={styles.menuItemText}>
                {t('about')}
              </Text>

            </Pressable>


            {/* --------------------------------------------------
                Language
            --------------------------------------------------- */}

            <LanguageMenu />

            </ScrollView>

          </Animated.View>

        </GestureDetector>
)}
      </View>
    </GestureHandlerRootView>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  // ==========================================================
  // 전체 앱
  // ==========================================================

  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },


  // ==========================================================
  // 현재 화면
  //
  // GameScreen / Rankings / Introduction
  // 모두 화면 전체를 차지한다.
  // ==========================================================

  screen: {
    flex: 1,
    width: '100%',
  },


  // ==========================================================
  // Start 화면
  //
  // 시작 화면에서만 가운데 정렬을 사용한다.
  // GameScreen에는 이 스타일을 적용하지 않는다.
  // ==========================================================

  main: {
    flex: 1,
    width: '100%',

    alignItems: 'center',
    justifyContent: 'center',

    paddingHorizontal: 24,
  },


  // ==========================================================
  // AdMob Banner (시작 화면 맨 밑)
  // ==========================================================

  adContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 5,
    backgroundColor: '#fff',
  },


  // ==========================================================
  // Hamburger
  // ==========================================================

  menuButton: {
    position: 'absolute',

    top: 12,
    right: 16,

    width: 48,
    height: 48,

    alignItems: 'center',
    justifyContent: 'center',

    borderRadius: 24,

    zIndex: 100,
    elevation: 100,
  },

  hamburgerLine: {
    width: 24,
    height: 2,

    marginVertical: 3,

    backgroundColor: '#222',

    borderRadius: 1,
  },


  // ==========================================================
  // Start Title
  // ==========================================================

  titleContainer: {
    alignItems: 'center',

    marginBottom: 50,
  },

  title: {
    fontSize: 42,

    fontWeight: '800',

    color: '#222',

    letterSpacing: -1,
  },

  subtitle: {
    marginTop: 10,

    fontSize: 16,

    color: '#777',
  },


  // ==========================================================
  // Line Select (시작 라인)
  // ==========================================================

  lineSelect: {
    marginTop: 28,

    alignItems: 'center',
  },

  lineSelectLabel: {
    fontSize: 16,

    fontWeight: '700',

    color: '#555',
  },

  lineButtons: {
    marginTop: 10,

    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },

  lineButton: {
    width: 48,
    height: 48,

    alignItems: 'center',
    justifyContent: 'center',

    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#ccc',

    backgroundColor: '#fff',
  },

  lineButtonSelected: {
    borderColor: '#222',

    backgroundColor: '#222',
  },

  lineButtonText: {
    fontSize: 18,

    fontWeight: '700',

    color: '#333',
  },

  lineButtonTextSelected: {
    color: '#fff',
  },


  // ==========================================================
  // Start Button
  // ==========================================================

  startButton: {
    width: 240,
    height: 64,

    marginTop: 32,

    alignItems: 'center',
    justifyContent: 'center',

    borderRadius: 32,

    backgroundColor: '#222',

    elevation: 4,

    shadowColor: '#000',

    shadowOffset: {
      width: 0,
      height: 3,
    },

    shadowOpacity: 0.2,
    shadowRadius: 5,
  },

  soundToggles: {
    marginTop: 18,
  },

  startButtonPressed: {
    transform: [
      {
        scale: 0.97,
      },
    ],
  },

  startButtonText: {
    fontSize: 21,

    fontWeight: '700',

    color: '#fff',
  },


  // ==========================================================
  // Overlay
  // ==========================================================

  overlay: {
    ...StyleSheet.absoluteFill,

    backgroundColor: '#000',
  },


  // ==========================================================
  // Side Menu
  // ==========================================================

  sideMenu: {
    position: 'absolute',

    top: 0,
    right: 0,
    bottom: 0,

    backgroundColor: '#fff',

    zIndex: 200,
    elevation: 200,

    shadowColor: '#000',

    shadowOffset: {
      width: -4,
      height: 0,
    },

    shadowOpacity: 0.25,
    shadowRadius: 10,
  },


  // ==========================================================
  // Menu Header
  // ==========================================================

  menuHeader: {
    height: 72,

    paddingHorizontal: 20,

    flexDirection: 'row',

    alignItems: 'center',
    justifyContent: 'space-between',

    borderBottomWidth:
      StyleSheet.hairlineWidth,

    borderBottomColor: '#ddd',
  },

  menuTitle: {
    fontSize: 22,

    fontWeight: '700',

    color: '#222',
  },

  closeButton: {
    width: 44,
    height: 44,

    alignItems: 'center',
    justifyContent: 'center',
  },

  closeText: {
    fontSize: 32,

    fontWeight: '300',

    color: '#555',
  },


  // ==========================================================
  // Menu Item
  // ==========================================================

  menuBody: {
    flex: 1,
  },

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
    fontSize: 18,

    fontWeight: '600',

    color: '#333',
  },

});
