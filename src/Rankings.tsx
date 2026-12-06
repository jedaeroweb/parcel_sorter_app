import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {
  fetchLeaderboard,
  type LeaderboardItem,
  type LeaderboardPeriod,
} from './api/ranking';
import {config} from './config';
import {t, useLanguage} from './i18n';

type Props = {
  onBack?: () => void;
};

function formatDuration(ms: number) {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;

  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatStage(stage?: number | null) {
  return stage == null ? '-' : String(stage);
}

export function formatAccuracy(accuracy?: number | null) {
  if (accuracy == null || !Number.isFinite(accuracy)) {
    return '-';
  }

  /* 100 → "100%", 87.5 → "87.5%" */
  return `${Number(accuracy.toFixed(1))}%`;
}

export default function Rankings({onBack}: Props) {
  const insets = useSafeAreaInsets();
  useLanguage();

  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [items, setItems] = useState<LeaderboardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);

      try {
        const res = await fetchLeaderboard(period);
        setItems(res.items);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setItems([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period],
  );

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View
      style={[
        styles.container,
        {paddingTop: 12 + insets.top, paddingBottom: insets.bottom},
      ]}>
      <View style={[styles.header, {paddingLeft: insets.left, paddingRight: insets.right}]}>
        <Pressable style={styles.backButton} onPress={onBack} hitSlop={8}>
          <Text style={styles.backButtonText}>←</Text>
        </Pressable>

        <Text style={styles.title}>{t('rankings')}</Text>

        <View style={styles.backButton} />
      </View>

      <View style={styles.tabs}>
        {(['all', 'daily'] as const).map(p => (
          <Pressable
            key={p}
            style={[styles.tab, period === p && styles.tabActive]}
            onPress={() => setPeriod(p)}>
            <Text style={[styles.tabText, period === p && styles.tabTextActive]}>
              {t(p === 'all' ? 'periodAll' : 'periodDaily')}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{t('rankingsLoadFailed')}</Text>
          <Text style={styles.errorDetail}>{error}</Text>
          {config.env === 'development' && (
            <Text style={styles.errorDetail}>{config.apiBaseUrl}</Text>
          )}
          <Pressable style={styles.retryButton} onPress={() => load()}>
            <Text style={styles.retryText}>{t('retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => `${item.rank}-${item.nickname}`}
          contentContainerStyle={[
            styles.list,
            {paddingLeft: 16 + insets.left, paddingRight: 16 + insets.right},
          ]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />
          }
          ListHeaderComponent={
            items.length > 0 ? (
              <View style={styles.headerRow}>
                <Text style={[styles.rank, styles.headerText]}>#</Text>
                <Text style={[styles.nickname, styles.headerText]}>
                  {t('nickname')}
                </Text>
                <Text style={[styles.duration, styles.headerText]}>⏱</Text>
                <Text style={[styles.score, styles.headerText]}>
                  {t('performance')}
                </Text>
                <Text style={[styles.stage, styles.headerText]}>{t('line')}</Text>
                <Text style={[styles.accuracy, styles.headerText]}>
                  {t('accuracy')}
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <Text style={styles.empty}>{t('noRecords')}</Text>
          }
          renderItem={({item}) => (
            <View style={styles.row}>
              <Text style={[styles.rank, item.rank <= 3 && styles.topRank]}>
                {item.rank <= 3 ? ['🥇', '🥈', '🥉'][item.rank - 1] : item.rank}
              </Text>
              <Text style={styles.nickname} numberOfLines={1}>
                {item.nickname}
              </Text>
              <Text style={styles.duration}>{formatDuration(item.duration_ms)}</Text>
              <Text style={styles.score}>{item.score}</Text>
              <Text style={styles.stage} testID={`stage-${item.rank}`}>
                {formatStage(item.stage)}
              </Text>
              <Text style={styles.accuracy} testID={`accuracy-${item.rank}`}>
                {formatAccuracy(item.accuracy)}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },

  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },

  backButtonText: {
    fontSize: 30,
    color: '#222',
  },

  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#222',
  },

  tabs: {
    flexDirection: 'row',
    alignSelf: 'center',
    marginVertical: 12,
    backgroundColor: '#e5e7eb',
    borderRadius: 12,
    padding: 4,
  },

  tab: {
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 9,
  },

  tabActive: {
    backgroundColor: '#fff',
  },

  tabText: {
    fontSize: 15,
    color: '#6b7280',
    fontWeight: '600',
  },

  tabTextActive: {
    color: '#111827',
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  errorText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#b91c1c',
    marginBottom: 6,
  },

  errorDetail: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 4,
  },

  retryButton: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#0284c7',
  },

  retryText: {
    color: '#fff',
    fontWeight: '700',
  },

  list: {
    paddingBottom: 24,
  },

  empty: {
    textAlign: 'center',
    marginTop: 40,
    color: '#6b7280',
    fontSize: 15,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },

  headerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9ca3af',
  },

  rank: {
    width: 44,
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },

  topRank: {
    fontSize: 22,
  },

  nickname: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
  },

  duration: {
    width: 60,
    textAlign: 'right',
    fontSize: 13,
    color: '#9ca3af',
  },

  score: {
    width: 72,
    textAlign: 'right',
    fontSize: 17,
    fontWeight: '800',
    color: '#0284c7',
  },

  stage: {
    width: 48,
    textAlign: 'right',
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },

  accuracy: {
    width: 64,
    textAlign: 'right',
    fontSize: 15,
    color: '#16a34a',
  },
});
