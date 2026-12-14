import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, FONT_WEIGHT } from '../theme';

interface PaginationProps {
  totalPages: number;
  /** 1-based index of the active page. */
  currentPage: number;
}

const Pagination: React.FC<PaginationProps> = ({ totalPages, currentPage }) => {
  return (
    <View style={styles.container}>
      {Array.from({ length: totalPages }, (_, index) => {
        const isActive = index + 1 === currentPage;
        return (
          <View
            key={index}
            style={[styles.pageDot, isActive && styles.pageDotActive]}
          >
            <Text style={[styles.pageText, isActive && styles.pageTextActive]}>
              {index + 1}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  pageDot: {
    minWidth: 28,
    borderRadius: RADIUS.default,
    padding: SPACING.xs,
    marginHorizontal: SPACING.xs,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceBorder,
  },
  pageDotActive: {
    backgroundColor: COLORS.primary,
  },
  pageText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: FONT_WEIGHT.bold,
  },
  pageTextActive: {
    color: COLORS.surface,
  },
});

export default Pagination;
