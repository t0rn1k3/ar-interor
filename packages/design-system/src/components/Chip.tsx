import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, FONT_WEIGHT } from '../theme';

interface ChipProps {
  label: string;
  onClose?: () => void;
  variant?: 'default' | 'outlined';
}

const Chip: React.FC<ChipProps> = ({ label, onClose, variant = 'default' }) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.chip, variant === 'outlined' && styles.outlined]}
        onPress={onClose}
        disabled={!onClose}
      >
        <Text style={styles.chipText}>{label}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  chip: {
    borderRadius: RADIUS.default,
    padding: SPACING.md,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  outlined: {
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  chipText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: FONT_WEIGHT.bold,
  },
});

export default Chip;
