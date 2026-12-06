/*
 * 게임 종료 후 닉네임을 입력해서 점수를 랭킹 서버에 등록한다.
 */

import React, {useState} from 'react';

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {ApiError, submitScore} from './api/ranking';
import {
  NICKNAME_MAX_LENGTH,
  buildScorePayload,
  normalizeNickname,
} from './api/scorePayload';
import {t, useLanguage} from './i18n';
import type {GameResult} from './game/types';

type Props = {
  result: GameResult;
  /* 게임 시작 시 발급받은 세션 토큰 (없거나 만료면 새로 발급) */
  getToken: () => Promise<string>;
  resetToken: () => void;
};

type Status =
  | {type: 'idle'}
  | {type: 'submitting'}
  | {type: 'done'; rank: number}
  | {type: 'error'; message: string};

export default function ScoreSubmit({result, getToken, resetToken}: Props) {
  useLanguage();

  const [nickname, setNickname] = useState('');
  const [status, setStatus] = useState<Status>({type: 'idle'});

  const submit = async () => {
    if (status.type === 'submitting') {
      return;
    }

    const checked = normalizeNickname(nickname, t('anonymous'));

    if (!checked.ok) {
      setStatus({
        type: 'error',
        message: t(
          checked.reason === 'length' ? 'nicknameLength' : 'nicknameInvalidChars',
        ),
      });
      return;
    }

    setStatus({type: 'submitting'});

    const payload = buildScorePayload(result, checked.nickname);

    try {
      let res;

      try {
        res = await submitScore(await getToken(), payload);
      } catch (e) {
        /* 토큰 만료/무효 → 새 세션으로 한 번 더 */
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          resetToken();
          res = await submitScore(await getToken(), payload);
        } else {
          throw e;
        }
      }

      /* 같은 세션으로 중복 등록하지 않도록 */
      resetToken();

      setStatus({type: 'done', rank: res.rank});
    } catch (e) {
      setStatus({
        type: 'error',
        message: e instanceof Error ? e.message : String(e),
      });
    }
  };

  if (status.type === 'done') {
    return (
      <Text style={s.done} testID="submit-done">
        {t('submitted')} {status.rank}
      </Text>
    );
  }

  const busy = status.type === 'submitting';

  return (
    <View style={s.container}>
      <View style={s.row}>
        <TextInput
          style={s.input}
          value={nickname}
          onChangeText={setNickname}
          placeholder={t('nicknamePlaceholder')}
          placeholderTextColor="#9ca3af"
          maxLength={NICKNAME_MAX_LENGTH}
          editable={!busy}
          returnKeyType="done"
          onSubmitEditing={submit}
          testID="nickname-input"
        />

        <Pressable
          style={({pressed}) => [s.button, (pressed || busy) && s.pressed]}
          disabled={busy}
          onPress={submit}
          testID="submit-score-button">
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.buttonText}>
              {status.type === 'error' ? t('retry') : t('submitScore')}
            </Text>
          )}
        </Pressable>
      </View>

      {status.type === 'error' && (
        <Text style={s.error} testID="submit-error">
          {t('submitFailed')}: {status.message}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: 14,
  },

  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },

  input: {
    width: 220,
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: '#ffffff',
    color: '#111827',
    fontSize: 16,
  },

  button: {
    minWidth: 110,
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pressed: {
    opacity: 0.7,
  },

  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  error: {
    marginTop: 8,
    color: '#fca5a5',
    fontSize: 13,
  },

  done: {
    color: '#86efac',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 14,
  },
});
