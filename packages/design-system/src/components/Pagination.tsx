import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS } from '../theme';

interface PaginationProps {
  totalPages: number;
  currentPage: number;
}

const Pagination: React.FC<PaginationProps> = ({ totalPages, currentPage }) => {
  return (
    <View style={styles.container}>
      {Array.from({ length: totalPages }, (_, index) => (
        <View
          key={index}
          style={[
            styles.pageDot,
            {
              backgroundColor:
                index + 1 === currentPage
                  ? COLORS.primary
                  : COLORS.surfaceBorder,
            },
          ]}
        >
          <Text style={styles.pageText}>{index + 1}>
          </Text>
        </View>
      ))}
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
    borderRadius: RADIUS.default,
    padding: SPACING.xs,
    marginHorizontal: SPACING.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontFamily: 'SystemBold',
  },
});

export default Pagination;