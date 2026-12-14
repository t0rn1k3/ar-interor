import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS, FONT_WEIGHT } from '../theme';

type ButtonVariant = 'primary' | 'secondary' | 'outline';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[
        styles.buttonContainer,
        containerStyles[variant],
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, textStyles[variant]]}>{title}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  buttonContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.default,
    borderWidth: 1,
    ...SHADOWS.medium,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
  disabled: {
    opacity: 0.5,
  },
});

const containerStyles = StyleSheet.create({
  primary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  secondary: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.surfaceBorder,
  },
  outline: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.primary,
  },
});

// Text color has to be set on the <Text>; a `color` on the touchable itself
// is ignored by React Native.
const textStyles = StyleSheet.create({
  primary: { color: COLORS.surface },
  secondary: { color: COLORS.textPrimary },
  outline: { color: COLORS.primary },
});

export default Button;
