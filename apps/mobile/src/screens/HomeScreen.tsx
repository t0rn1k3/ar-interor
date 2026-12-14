import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import CategoryPills, { type CategoryFilter } from '../components/CategoryPills';
import CreditsBadge from '../components/CreditsBadge';
import ProductCard from '../components/ProductCard';
import { FEATURED_CATEGORIES, FEATURED_LISTINGS } from '../data/featuredCatalog';
import { useStudioState } from '../state/StudioState';
import { theme } from '../theme/theme';

type HomeScreenProps = {
  onStartScan: () => void;
  onOpenCart: () => void;
};

const HomeScreen = ({ onStartScan, onOpenCart }: HomeScreenProps) => {
  const { credits } = useStudioState();
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const listings = useMemo(
    () =>
      FEATURED_LISTINGS.filter((listing) => {
        if (filter === 'all') {
          return true;
        }
        const category = FEATURED_CATEGORIES.find((item) => item.slug === filter);
        return category !== undefined && listing.product.category_id === category.id;
      }),
    [filter],
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>AR Interior</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={onOpenCart}
            accessibilityRole="button"
            accessibilityLabel="Open cart"
          >
            <Text style={styles.headerAction}>Cart</Text>
          </TouchableOpacity>
          <CreditsBadge credits={credits} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>Scandinavian collection</Text>
        <Text style={styles.heading}>Pieces for a quiet room</Text>
        <CategoryPills
          categories={FEATURED_CATEGORIES}
          selected={filter}
          onSelect={setFilter}
        />
        <View style={styles.grid}>
          {listings.map((listing) => (
            <ProductCard
              key={listing.product.id}
              product={listing.product}
              swatch={listing.swatch}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.ctaButton}
          onPress={onStartScan}
          accessibilityRole="button"
          accessibilityLabel="Start AR room scan"
        >
          <Text style={styles.ctaButtonText}>Start AR Room Scan</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.background,
    flex: 1,
  },
  header: {
    alignItems: 'center',
    borderBottomColor: theme.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing,
    paddingVertical: 12,
  },
  headerText: {
    color: theme.textPrimary,
    flexShrink: 1,
    fontSize: 22,
    fontWeight: '700',
  },
  headerActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  headerAction: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  content: {
    padding: theme.spacing,
    paddingBottom: 24,
  },
  kicker: {
    color: theme.textSecondary,
    fontSize: 13,
    letterSpacing: 0.4,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  heading: {
    color: theme.textPrimary,
    fontSize: 28,
    fontWeight: '600',
    marginBottom: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  footer: {
    backgroundColor: theme.background,
    borderTopColor: theme.border,
    borderTopWidth: 1,
    padding: theme.spacing,
  },
  ctaButton: {
    alignItems: 'center',
    backgroundColor: theme.primary,
    borderRadius: 16,
    paddingVertical: 16,
  },
  ctaButtonText: {
    color: theme.surface,
    fontSize: 17,
    fontWeight: '700',
  },
});

export default HomeScreen;
