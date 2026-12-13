import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface DropdownProps {
  label: string;
  options: string[];
  onSelect: (value: string) => void;
}

const Dropdown: React.FC<DropdownProps> = ({ label, options, onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState(options[0] || '');

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[
          styles.dropdown,
          {
            borderColor: isOpen ? COLORS.primary : COLORS.surfaceBorder,
          },
        ]}
        onPress={> setIsOpen(!isOpen)}
      >
        <Text style={styles.dropdownText}>{selectedOption}</Text>
      </TouchableOpacity>
      
      {isOpen && (
        <View style={styles.dropdownList}>
          {options.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.dropdownItem,
                {
                  backgroundColor:
                    option === selectedOption ? COLORS.surfaceBorder : 'transparent',
                },
              ]}
              onPress={> {
                setSelectedOption(option);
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
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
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
    fontFamily: 'SystemBold',
  },
  dropdownList: {
    position: 'absolute',
    width: '100%',
    marginTop: 5,
    borderRadius: RADIUS.default,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.textPrimary,
    ...SHADOWS.medium,
  },
  dropdownItem: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  dropdownItemText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: 'System',
  },
});

export default Dropdown;