import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface ProgressBarProps {
  /** Completion ratio from 0 to 1; values outside that range are clamped. */
  progress: number;
  color?: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  color = COLORS.primary,
}) => {
  const ratio = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : 0;

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
    >
      <View
        style={[
          styles.progressFill,
          { width: `${ratio * 100}%`, backgroundColor: color },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 8,
    borderRadius: RADIUS.default,
    backgroundColor: COLORS.surfaceBorder,
    overflow: 'hidden',
    marginTop: SPACING.md,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.default,
  },
});

export default ProgressBar;
