import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING } from '../theme';

interface TypographyProps {
  children: React.ReactNode;
  variant?: 'heading' | 'subheading' | 'body' | 'caption';
  style?: TextStyle;
}

const Typography: React.FC<TypographyProps> = ({
  children,
  variant = 'body',
  style,
}) => {
  const variantStyles = () => {
    switch (variant) {
      case 'heading':
        return {
          fontSize: 24,
          fontFamily: FONTS.bold,
          color: COLORS.textPrimary,
          marginBottom: SPACING.md,
        };
      case 'subheading':
        return {
          fontSize: 20,
          fontFamily: FONTS.bold,
          color: COLORS.textPrimary,
          marginBottom: SPACING.sm,
        };
      case 'body':
        return {
          fontSize: 16,
          fontFamily: FONTS.regular,
          color: COLORS.textPrimary,
        };
      case 'caption':
        return {
          fontSize: 12,
          fontFamily: FONTS.regular,
          color: COLORS.textSecondary,
        };
      default:
        return {};
    }
  };

  return (
    <Text style={[
      styles.typography,
      variantStyles(),
      style,
    ]}>
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  typography: {
    textAlign: 'left',
  },
});

export default Typography;