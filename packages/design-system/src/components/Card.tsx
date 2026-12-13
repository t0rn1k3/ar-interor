import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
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
        variant === 'elevated' ? SHADOWS.medium : null,
        {
          borderRadius: RADIUS.default,
          padding: SPACING.md,
        },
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
    borderWidth: variant === 'default' ? 1 : 0,
  },
});

export default Card;