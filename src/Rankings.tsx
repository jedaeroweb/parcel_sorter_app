import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

type Props = {
  onBack?: () => void;
};

export default function Rankings({
  onBack,
}: Props) {
  return (
    <View style={styles.container}>

      <Pressable
        style={styles.backButton}
        onPress={onBack}>
        <Text style={styles.backButtonText}>
          ←
        </Text>
      </Pressable>

      <Text style={styles.title}>
        순위
      </Text>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  backButton: {
    position: 'absolute',
    top: 12,
    left: 16,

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
    fontSize: 32,
    fontWeight: '700',
    color: '#222',
  },
});