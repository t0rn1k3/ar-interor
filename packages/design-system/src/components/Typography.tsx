import React from 'react';
import { Text, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { COLORS, FONT_WEIGHT, SPACING } from '../theme';

type TypographyVariant = 'heading' | 'subheading' | 'body' | 'caption';

interface TypographyProps {
  children: React.ReactNode;
  variant?: TypographyVariant;
  style?: StyleProp<TextStyle>;
}

const Typography: React.FC<TypographyProps> = ({
  children,
  variant = 'body',
  style,
}) => {
  return (
    <Text style={[styles.typography, variantStyles[variant], style]}>
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  typography: {
    textAlign: 'left',
  },
});

const variantStyles = StyleSheet.create({
  heading: {
    fontSize: 24,
    fontWeight: FONT_WEIGHT.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  subheading: {
    fontSize: 20,
    fontWeight: FONT_WEIGHT.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  body: {
    fontSize: 16,
    fontWeight: FONT_WEIGHT.regular,
    color: COLORS.textPrimary,
  },
  caption: {
    fontSize: 12,
    fontWeight: FONT_WEIGHT.regular,
    color: COLORS.textSecondary,
  },
});

export default Typography;
