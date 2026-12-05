import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';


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

  return (
    <View style={styles.container}>

      {/* ======================================================
          Header
      ======================================================= */}

      <View style={styles.header}>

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
          소개
        </Text>


        {/* 제목 중앙 정렬용 */}
        <View style={styles.headerSpace} />

      </View>


      {/* ======================================================
          Content
      ======================================================= */}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>


        {/* ====================================================
            Intro
        ===================================================== */}

        <View style={styles.section}>

          <Text style={styles.sectionTitle}>
            이 게임은 무엇인가요?
          </Text>

          <Text style={styles.description}>
            컨베이어 벨트 위의 물건을 제한 시간 안에
            분류하는 게임입니다.
          </Text>

          <Text style={styles.description}>
            물류센터 아르바이트와 택배 분류 작업의
            긴장감을 체험해 보세요.
          </Text>

        </View>


        {/* ====================================================
            Play
        ===================================================== */}

        <View style={styles.section}>

          <Text style={styles.sectionTitle}>
            🎮 플레이 방법
          </Text>


          <View style={styles.list}>

            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                📦
              </Text>

              <Text style={styles.listText}>
                아이템을 드래그합니다.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🗂️
              </Text>

              <Text style={styles.listText}>
                드래그한 아이템을 해당 번호 RT에 넣습니다.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🔍
              </Text>

              <Text style={styles.listText}>
                번호가 안 보이는 것(???)은 클릭하여
                번호가 나오게 합니다.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                📤
              </Text>

              <Text style={styles.listText}>
                꽉 찬 RT는 보내고 새로운 RT로 바꿔주세요.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🏆
              </Text>

              <Text style={styles.listText}>
                높은 점수를 노립니다.
              </Text>

            </View>

          </View>

        </View>


        {/* ====================================================
            Tips
        ===================================================== */}

        <View style={styles.section}>

          <Text style={styles.sectionTitle}>
            💡 팁
          </Text>


          <View style={styles.list}>

            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🧠
              </Text>

              <Text style={styles.listText}>
                미리 계획하세요.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                ⚡
              </Text>

              <Text style={styles.listText}>
                서두르지 마세요.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                📚
              </Text>

              <Text style={styles.listText}>
                비슷한 물건끼리 모아 정리하세요.
              </Text>

            </View>


            <View style={styles.listItem}>

              <Text style={styles.listIcon}>
                🚫
              </Text>

              <Text style={styles.listText}>
                최대한 아이템을 떨어뜨리지 않도록 하세요.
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