import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface ProgressBarProps {
  progress: number;
  color?: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ progress, color = COLORS.primary }) => {
  return (
    <View style={styles.container}>
      <View
        style={[
          styles.progressBar,
          {
            width: `${progress * 100}%`,
            backgroundColor: color,
          },
        ]}
      >
        <View style={styles.progressFill} />
      </View>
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
  progressBar: {
    height: '100%',
    justifyContent: 'center',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.default,
  },
});

export default ProgressBar;