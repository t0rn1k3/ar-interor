import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Category, CategorySlug } from '@ar-interior/shared-types';
import { useI18n } from '../i18n/I18nProvider';
import { theme } from '../theme/theme';

export type CategoryFilter = CategorySlug | 'all';

type CategoryPillsProps = {
  categories: readonly Category[];
  selected: CategoryFilter;
  onSelect: (filter: CategoryFilter) => void;
};

const CategoryPills = ({ categories, selected, onSelect }: CategoryPillsProps) => {
  const { t, categoryName } = useI18n();

  return (
    <View style={styles.row}>
      <Pill label={t('categories.all')} selected={selected === 'all'} onPress={() => onSelect('all')} />
      {categories.map((category) => (
        <Pill
          key={category.id}
          label={categoryName(category.slug, category.name)}
          selected={selected === category.slug}
          onPress={() => onSelect(category.slug)}
        />
      ))}
    </View>
  );
};

type PillProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

const Pill = ({ label, selected, onPress }: PillProps) => {
  const { t } = useI18n();

  return (
    <TouchableOpacity
      style={[styles.pill, selected && styles.pillSelected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={t('categories.show', { label })}
    >
      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillSelected: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  pillText: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  pillTextSelected: {
    color: theme.surface,
  },
});

export default CategoryPills;
