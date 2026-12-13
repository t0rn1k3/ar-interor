import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface BadgeProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'outline';
}

const Badge: React.FC<BadgeProps> = ({ label, variant = 'primary' }) => {
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor:
            variant === 'primary' 
              ? COLORS.primary
              : variant === 'secondary' 
                ? COLORS.secondary
                : 'transparent',
          borderColor:
            variant === 'outline' 
              ? COLORS.surfaceBorder
              : 'transparent',
        },
      ]}
    >
      <Text style={styles.badgeText}>{label}>
      </Text>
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
    color:
      variant === 'outline' 
        ? COLORS.textPrimary
        : COLORS.surface,
    fontSize: 12,
    fontFamily: 'SystemBold',
  },
});

export default Badge;