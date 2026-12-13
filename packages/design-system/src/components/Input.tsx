import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, FONTS } from '../theme';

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
        style={[
          styles.input,
          {
            color: COLORS.textPrimary,
            fontFamily: FONTS.regular,
          },
          variant === 'outlined' && {
            borderWidth: 1,
            borderColor: COLORS.surfaceBorder,
            borderRadius: RADIUS.default,
            padding: SPACING.md,
          },
        ]}
        placeholderTextColor={COLORS.textSecondary}
      >
      </TextInput>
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
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.default,
  },
});

export default Input;