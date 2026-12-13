import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface LoadingIndicatorProps {
  size?: number;
  color?: string;
}

const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({ size = 40, color = COLORS.primary }) => {
  return (
    <View style={[
      styles.container,
      {
        width: size,
        height: size,
      },
    ]}>
      <View style={[
        styles.spinner,
        {
          backgroundColor: color,
        },
      ]}>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  spinner: {
    width: '50%',
    height: '50%',
    borderRadius: RADIUS.default,
    borderWidth: 2,
    borderColor: COLORS.surface,
    borderStyle: 'solid',
    backgroundColor: COLORS.surface,
    opacity: 0.5,
  },
});

export default LoadingIndicator;