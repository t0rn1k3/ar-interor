import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme';

interface SearchableDropdownProps {
  label: string;
  options: string[];
  onSelect: (value: string) => void;
}

const SearchableDropdown: React.FC<SearchableDropdownProps> = ({ label, options, onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredOptions, setFilteredOptions] = useState(options);

  const handleSearch = (text: string) => {
    setSearchTerm(text);
    const filtered = options.filter(option =>
      option.toLowerCase().includes(text.toLowerCase())
    );
    setFilteredOptions(filtered);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}>
      </Text>
      <View style={styles.dropdownContainer}>
        <TextInput
          value={searchTerm}
          onChangeText={handleSearch}
          placeholder="Search..."
          style={styles.searchInput}
        >
        </TextInput>
        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={> setIsOpen(!isOpen)}
        >
          <Text style={styles.dropdownText}>{searchTerm || 'Select an option'}>
          </Text>
        </TouchableOpacity>
      </View>
      
      {isOpen && (
        <View style={styles.dropdownList}>
          {filteredOptions.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.dropdownItem,
                {
                  backgroundColor:
                    option === searchTerm ? COLORS.surfaceBorder : 'transparent',
                },
              ]}
              onPress={> {
                setSearchTerm(option);
                onSelect(option);
                setIsOpen(false);
              }}
            >
              <Text style={styles.dropdownItemText}>{option}>
              </Text>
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
  dropdownContainer: {
    borderWidth: 1,
    borderRadius: RADIUS.default,
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  searchInput: {
    padding: SPACING.md,
    fontSize: 16,
    fontFamily: 'System',
  },
  dropdownTrigger: {
    padding: SPACING.md,
    justifyContent: 'center',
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

export default SearchableDropdown;