import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface StepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

const Stepper: React.FC<StepperProps> = ({ value, min = 0, max = 100, onChange }) => {
  const [currentValue, setCurrentValue] = useState(value);

  const increment = () => {
    if (currentValue < max) {
      setCurrentValue(currentValue + 1);
      onChange(currentValue + 1);
    }
  };

  const decrement = () => {
    if (currentValue > min) {
      setCurrentValue(currentValue - 1);
      onChange(currentValue - 1);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.button}
        onPress={decrement}
        disabled={currentValue === min}
      >
        <Text style={styles.buttonText}>-</Text>
      </TouchableOpacity>
      <Text style={styles.value}>{currentValue}>
      </Text>
      <TouchableOpacity
        style={styles.button}
        onPress={increment}
        disabled={currentValue === max}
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
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
    padding: SPACING.xs,
    marginHorizontal: SPACING.xs,
  },
  buttonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: 'SystemBold',
  },
  value: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: 'SystemBold',
    marginHorizontal: SPACING.xs,
  },
});

export default Stepper;