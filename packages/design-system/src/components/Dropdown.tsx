import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS, FONT_WEIGHT } from '../theme';

interface DropdownProps {
  label: string;
  options: string[];
  /** Currently selected option; nothing is selected when omitted or empty. */
  value?: string;
  placeholder?: string;
  onSelect: (value: string) => void;
}

const Dropdown: React.FC<DropdownProps> = ({
  label,
  options,
  value,
  placeholder = 'Select an option',
  onSelect,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.anchor}>
        <TouchableOpacity
          style={[
            styles.dropdown,
            { borderColor: isOpen ? COLORS.primary : COLORS.surfaceBorder },
          ]}
          onPress={() => setIsOpen(!isOpen)}
        >
          <Text style={[styles.dropdownText, !value && styles.placeholderText]}>
            {value || placeholder}
          </Text>
        </TouchableOpacity>

        {isOpen && (
          <View style={styles.dropdownList}>
            {options.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.dropdownItem,
                  option === value && styles.dropdownItemSelected,
                ]}
                onPress={() => {
                  onSelect(option);
                  setIsOpen(false);
                }}
              >
                <Text style={styles.dropdownItemText}>{option}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
    zIndex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: FONT_WEIGHT.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  anchor: {
    position: 'relative',
  },
  dropdown: {
    height: 50,
    borderWidth: 1,
    borderRadius: RADIUS.default,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.surface,
  },
  dropdownText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: FONT_WEIGHT.bold,
  },
  placeholderText: {
    color: COLORS.textSecondary,
    fontWeight: FONT_WEIGHT.regular,
  },
  dropdownList: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: SPACING.xs,
    borderRadius: RADIUS.default,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.surface,
    ...SHADOWS.medium,
  },
  dropdownItem: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  dropdownItemSelected: {
    backgroundColor: COLORS.surfaceBorder,
  },
  dropdownItemText: {
    color: COLORS.textPrimary,
    fontSize: 16,
  },
});

export default Dropdown;
