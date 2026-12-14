import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface InputProps {
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  variant?: 'default' | 'outlined';
}

const Input: React.FC<InputProps> = ({
  placeholder,
  value,
  onChangeText,
  variant = 'default',
}) => {
  return (
    <View style={styles.container}>
      <TextInput
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        style={[styles.input, variant === 'outlined' && styles.outlined]}
        placeholderTextColor={COLORS.textSecondary}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  input: {
    height: 50,
    padding: SPACING.md,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
  },
  outlined: {
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
});

export default Input;
