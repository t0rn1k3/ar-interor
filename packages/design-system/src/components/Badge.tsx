import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, FONT_WEIGHT } from '../theme';

type BadgeVariant = 'primary' | 'secondary' | 'outline';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const Badge: React.FC<BadgeProps> = ({ label, variant = 'primary' }) => {
  return (
    <View style={[styles.badge, containerStyles[variant]]}>
      <Text style={[styles.badgeText, textStyles[variant]]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: RADIUS.default,
    padding: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: FONT_WEIGHT.bold,
  },
});

const containerStyles = StyleSheet.create({
  primary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  secondary: {
    backgroundColor: COLORS.textSecondary,
    borderColor: COLORS.textSecondary,
  },
  outline: {
    backgroundColor: 'transparent',
    borderColor: COLORS.surfaceBorder,
  },
});

const textStyles = StyleSheet.create({
  primary: { color: COLORS.surface },
  secondary: { color: COLORS.surface },
  outline: { color: COLORS.textPrimary },
});

export default Badge;
