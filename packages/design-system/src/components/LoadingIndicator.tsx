import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { COLORS, SPACING } from '../theme';

interface LoadingIndicatorProps {
  size?: number;
  color?: string;
}

const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  size = 40,
  color = COLORS.primary,
}) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <ActivityIndicator
        size={size >= 36 ? 'large' : 'small'}
        color={color}
        accessibilityLabel="Loading"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
});

export default LoadingIndicator;
