import {StyleSheet} from 'react-native';

export const themeStyles = {
  light: StyleSheet.create({
    root: {backgroundColor: '#f3f4f6'},
    text: {color: '#111827'},
    soundChip: {backgroundColor: '#ffffff'},
  }),

  dark: StyleSheet.create({
    root: {backgroundColor: '#17191d'},
    text: {color: '#f9fafb'},
    soundChip: {backgroundColor: '#30343b'},
  }),
};

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
  },

  canvas: {
    flex: 1,
  },

  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ==========================================================
  // Portrait
  // ==========================================================

  rotateIcon: {
    fontSize: 56,
    marginBottom: 20,
  },

  rotateText: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 28,
  },

  // ==========================================================
  // Overlay
  // ==========================================================

  backdrop: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  backdropPress: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },

  resumeIcon: {
    fontSize: 64,
    color: '#ffffff',
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowRadius: 10,
  },

  resumeText: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
  },

  resumeHint: {
    marginTop: 6,
    fontSize: 13,
    color: '#d1d5db',
  },

  soundToggles: {
    position: 'absolute',
  },

  exitButton: {
    position: 'absolute',
    top: 18,
    right: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },

  exitButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },

  modalBody: {
    paddingHorizontal: 24,
  },

  modalTitle: {
    fontSize: 34,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 14,
  },

  good: {
    color: '#4ade80',
  },

  bad: {
    color: '#ef4444',
  },

  modalMessage: {
    fontSize: 16,
    color: '#e5e7eb',
    textAlign: 'center',
    marginBottom: 14,
  },

  resultRow: {
    flexDirection: 'row',
    gap: 28,
    marginBottom: 22,
  },

  resultItem: {
    alignItems: 'center',
  },

  resultLabel: {
    fontSize: 13,
    color: '#d1d5db',
  },

  resultValue: {
    marginTop: 2,
    fontSize: 24,
    fontWeight: '800',
    color: '#facc15',
  },

  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },

  primaryButton: {
    minWidth: 180,
    minHeight: 52,
    paddingHorizontal: 28,
    borderRadius: 14,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },

  primaryButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },

  secondaryButton: {
    minWidth: 140,
    minHeight: 52,
    paddingHorizontal: 24,
    borderRadius: 14,
    backgroundColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },

  secondaryButtonText: {
    color: '#e5e7eb',
    fontSize: 16,
    fontWeight: '700',
  },

  pressed: {
    transform: [{scale: 0.97}],
    opacity: 0.9,
  },
});
