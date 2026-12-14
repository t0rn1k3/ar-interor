import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, SHADOWS, FONT_WEIGHT } from '../theme';

interface SearchableDropdownProps {
  label: string;
  options: string[];
  onSelect: (value: string) => void;
}

const SearchableDropdown: React.FC<SearchableDropdownProps> = ({
  label,
  options,
  onSelect,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Derived on every render so the list never goes stale when `options` changes.
  const query = searchTerm.trim().toLowerCase();
  const filteredOptions = options.filter((option) =>
    option.toLowerCase().includes(query)
  );

  const handleSearch = (text: string) => {
    setSearchTerm(text);
    setIsOpen(true);
  };

  const handleSelect = (option: string) => {
    setSearchTerm(option);
    onSelect(option);
    setIsOpen(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.anchor}>
        <TextInput
          value={searchTerm}
          onChangeText={handleSearch}
          onFocus={() => setIsOpen(true)}
          placeholder="Search..."
          placeholderTextColor={COLORS.textSecondary}
          style={[
            styles.searchInput,
            { borderColor: isOpen ? COLORS.primary : COLORS.surfaceBorder },
          ]}
        />

        {isOpen && (
          <View style={styles.dropdownList}>
            {filteredOptions.length === 0 ? (
              <Text style={styles.emptyText}>No matches</Text>
            ) : (
              filteredOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.dropdownItem,
                    option === searchTerm && styles.dropdownItemSelected,
                  ]}
                  onPress={() => handleSelect(option)}
                >
                  <Text style={styles.dropdownItemText}>{option}</Text>
                </TouchableOpacity>
              ))
            )}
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
  searchInput: {
    height: 50,
    paddingHorizontal: SPACING.lg,
    fontSize: 16,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderRadius: RADIUS.default,
    backgroundColor: COLORS.surface,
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
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
});

export default SearchableDropdown;
