import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'elevated';
}

const Card: React.FC<CardProps> = ({ children, variant = 'default' }) => {
  return (
    <View
      style={[
        styles.cardContainer,
        variant === 'elevated' ? styles.elevated : styles.bordered,
      ]}
    >
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.surfaceBorder,
    borderRadius: RADIUS.default,
    padding: SPACING.md,
  },
  bordered: {
    borderWidth: 1,
  },
  elevated: {
    borderWidth: 0,
    ...SHADOWS.medium,
  },
});

export default Card;
