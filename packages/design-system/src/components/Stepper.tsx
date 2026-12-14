import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, FONT_WEIGHT } from '../theme';

interface StepperProps {
  /** Controlled value: the parent owns it and updates it in `onChange`. */
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

const Stepper: React.FC<StepperProps> = ({ value, min = 0, max = 100, onChange }) => {
  const canDecrement = value > min;
  const canIncrement = value < max;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, !canDecrement && styles.buttonDisabled]}
        onPress={() => onChange(value - 1)}
        disabled={!canDecrement}
        accessibilityLabel="Decrease"
      >
        <Text style={styles.buttonText}>-</Text>
      </TouchableOpacity>
      <Text style={styles.value}>{value}</Text>
      <TouchableOpacity
        style={[styles.button, !canIncrement && styles.buttonDisabled]}
        onPress={() => onChange(value + 1)}
        disabled={!canIncrement}
        accessibilityLabel="Increase"
      >
        <Text style={styles.buttonText}>+</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
  },
  button: {
    minWidth: 32,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    borderRadius: RADIUS.default,
    padding: SPACING.xs,
    marginHorizontal: SPACING.xs,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
  value: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
    marginHorizontal: SPACING.xs,
  },
});

export default Stepper;
