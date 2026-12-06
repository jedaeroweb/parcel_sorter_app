import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {t, useLanguage} from './i18n';


// ============================================================
// Types
// ============================================================

type Props = {
  onBack?: () => void;
};


// ============================================================
// Introduction
// ============================================================

export default function Introduction({
  onBack,
}: Props) {

  const insets = useSafeAreaInsets();
  useLanguage();

  return (
    <View style={styles.container}>

      {/* ======================================================
          Header
      ======================================================= */}

      <View
        style={[
          styles.header,
          {
            height: 64 + insets.top,
            paddingTop: insets.top,
            paddingLeft: 4 + insets.left,
            paddingRight: 4 + insets.right,
          },
        ]}>

        <Pressable
          style={({pressed}) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
          onPress={onBack}>

          <Text style={styles.backText}>
            ‹
          </Text>

        </Pressable>


        <Text style={styles.headerTitle}>
          {t('about')}
        </Text>


        {/* 제목 중앙 정렬용 */}
        <View style={styles.headerSpace} />

      </View>


      {/* ======================================================
          Content
      ======================================================= */}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          {
            paddingLeft: 20 + insets.left,
            paddingRight: 20 + insets.right,
            paddingBottom: 50 + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}>


        {/* ====================================================
            Intro
        ===================================================== */}

        <View style={styles.section}>

          <Text style={styles.sectionTitle}>
            {t('whatIsThis')}
          </Text>

          <Text style={styles.description}>
            {t('introDesc1')}
          </Text>

          <Text style={styles.description}>
            {t('introDesc2')}
          </Text>

        </View>


        {/* ====================================================
            Play
        ===================================================== */}

        <View style={styles.section}>

          <Text style={styles.sectionTitle}>
            {t('howToPlay')}
          </Text>


          <View style={styles.list}>

            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                📦
              </Text>

              <Text style={styles.listText}>
                {t('play1')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🗂️
              </Text>

              <Text style={styles.listText}>
                {t('play2')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🔍
              </Text>

              <Text style={styles.listText}>
                {t('play3')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                📤
              </Text>

              <Text style={styles.listText}>
                {t('play4')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🏆
              </Text>

              <Text style={styles.listText}>
                {t('play5')}
              </Text>

            </View>

          </View>

        </View>


        {/* ====================================================
            Tips
        ===================================================== */}

        <View style={styles.section}>

          <Text style={styles.sectionTitle}>
            {t('tips')}
          </Text>


          <View style={styles.list}>

            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🧠
              </Text>

              <Text style={styles.listText}>
                {t('tip1')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                ⚡
              </Text>

              <Text style={styles.listText}>
                {t('tip2')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                📚
              </Text>

              <Text style={styles.listText}>
                {t('tip3')}
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🚫
              </Text>

              <Text style={styles.listText}>
                {t('tip4')}
              </Text>

            </View>

          </View>

        </View>


        {/* ====================================================
            Footer
        ===================================================== */}

        <View style={styles.footer}>

          <Text style={styles.footerBrand}>
            Jedaeroweb
          </Text>

          <Text style={styles.footerText}>
            Copyleft © 2020 Jedaeroweb.
          </Text>

          <Text style={styles.footerText}>
            All wrongs reserved.
          </Text>

        </View>

      </ScrollView>

    </View>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  container: {
    flex: 1,

    backgroundColor: '#f5f5f5',
  },


  // ==========================================================
  // Header
  // ==========================================================

  header: {
    height: 64,

    paddingHorizontal: 4,

    flexDirection: 'row',

    alignItems: 'center',
    justifyContent: 'space-between',

    backgroundColor: '#fff',

    borderBottomWidth:
      StyleSheet.hairlineWidth,

    borderBottomColor: '#ddd',
  },


  backButton: {
    width: 56,
    height: 56,

    alignItems: 'center',
    justifyContent: 'center',

    borderRadius: 28,
  },


  backButtonPressed: {
    backgroundColor: '#eee',
  },


  backText: {
    marginTop: -5,

    fontSize: 40,

    fontWeight: '300',

    color: '#222',
  },


  headerTitle: {
    fontSize: 20,

    fontWeight: '700',

    color: '#222',
  },


  headerSpace: {
    width: 56,
  },


  // ==========================================================
  // Scroll
  // ==========================================================

  scrollView: {
    flex: 1,
  },


  content: {
    paddingHorizontal: 20,

    paddingTop: 28,
    paddingBottom: 50,
  },


  // ==========================================================
  // Section
  // ==========================================================

  section: {
    marginBottom: 34,

    padding: 22,

    backgroundColor: '#fff',

    borderRadius: 18,

    elevation: 2,

    shadowColor: '#000',

    shadowOffset: {
      width: 0,
      height: 2,
    },

    shadowOpacity: 0.08,

    shadowRadius: 5,
  },


  sectionTitle: {
    marginBottom: 18,

    fontSize: 22,

    fontWeight: '800',

    color: '#222',
  },


  description: {
    marginBottom: 8,

    fontSize: 16,

    lineHeight: 26,

    color: '#555',
  },


  // ==========================================================
  // List
  // ==========================================================

  list: {
    gap: 14,
  },


  listItem: {
    flexDirection: 'row',

    alignItems: 'flex-start',
  },


  listIcon: {
    width: 36,

    marginTop: 1,

    fontSize: 20,
  },


  listText: {
    flex: 1,

    fontSize: 16,

    lineHeight: 25,

    color: '#444',
  },


  // ==========================================================
  // Footer
  // ==========================================================

  footer: {
    marginTop: 5,

    paddingVertical: 20,

    alignItems: 'center',
  },


  footerBrand: {
    marginBottom: 8,

    fontSize: 16,

    fontWeight: '700',

    color: '#333',
  },


  footerText: {
    marginTop: 2,

    fontSize: 12,

    color: '#999',
  },

});