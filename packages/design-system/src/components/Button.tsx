import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  disabled?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
}) => {
  const buttonStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          backgroundColor: COLORS.primary,
          color: COLORS.surface,
        };
      case 'secondary':
        return {
          backgroundColor: COLORS.surface,
          color: COLORS.textPrimary,
          borderColor: COLORS.surfaceBorder,
          borderWidth: 1,
        };
      case 'outline':
        return {
          backgroundColor: COLORS.surface,
          color: COLORS.primary,
          borderColor: COLORS.primary,
          borderWidth: 1,
        };
      default:
        return {
          backgroundColor: COLORS.surface,
          color: COLORS.textPrimary,
        };
    }
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.buttonContainer,
        {
          paddingVertical: SPACING.md,
          paddingHorizontal: SPACING.lg,
          borderRadius: RADIUS.default,
          ...SHADOWS.medium,
          ...buttonStyles(),
        },
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  buttonContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontFamily: 'SystemBold',
  },
});

export default Button;