import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import CategoryPills, { type CategoryFilter } from '../components/CategoryPills';
import CreditsBadge from '../components/CreditsBadge';
import LanguageSwitch from '../components/LanguageSwitch';
import ProductCard from '../components/ProductCard';
import { useI18n } from '../i18n/I18nProvider';
import { useStudioState } from '../state/StudioState';
import { theme } from '../theme/theme';

type HomeScreenProps = {
  onStartScan: () => void;
  onOpenCart: () => void;
};

const HomeScreen = ({ onStartScan, onOpenCart }: HomeScreenProps) => {
  const { credits, catalog, catalogState, reloadCatalog } = useStudioState();
  const { locale, t, te } = useI18n();
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const listings = useMemo(
    () =>
      catalog.listings.filter((listing) => {
        if (filter === 'all') {
          return true;
        }
        const category = catalog.categories.find((item) => item.slug === filter);
        return category !== undefined && listing.product.category_id === category.id;
      }),
    [catalog, filter],
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>{t('app.name')}</Text>
        <View style={styles.headerActions}>
          <LanguageSwitch />
          <TouchableOpacity
            onPress={onOpenCart}
            accessibilityRole="button"
            accessibilityLabel={t('home.openCart')}
          >
            <Text style={styles.headerAction}>{t('common.cart')}</Text>
          </TouchableOpacity>
          <CreditsBadge credits={credits} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.kicker, locale === 'en' && styles.kickerUpper]}>{t('home.kicker')}</Text>
        <Text style={styles.heading}>{t('home.heading')}</Text>
        <CategoryPills
          categories={catalog.categories}
          selected={filter}
          onSelect={setFilter}
        />
        {catalogState.status === 'loading' ? (
          <ActivityIndicator style={styles.status} color={theme.primary} />
        ) : null}
        {catalogState.status === 'error' ? (
          <View style={styles.status}>
            <Text style={styles.statusText}>{te(catalogState.message)}</Text>
            <TouchableOpacity
              onPress={reloadCatalog}
              accessibilityRole="button"
              accessibilityLabel={t('home.retryCatalog')}
            >
              <Text style={styles.headerAction}>{t('common.tryAgain')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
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
          accessibilityLabel={t('home.startScanA11y')}
        >
          <Text style={styles.ctaButtonText}>{t('home.startScan')}</Text>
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
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing,
    paddingVertical: 12,
    gap: 8,
  },
  headerText: {
    color: theme.textPrimary,
    flexGrow: 1,
    flexShrink: 1,
    fontSize: 22,
    fontWeight: '700',
  },
  headerActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 0,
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
  },
  kickerUpper: {
    textTransform: 'uppercase',
  },
  heading: {
    color: theme.textPrimary,
    fontSize: 28,
    fontWeight: '600',
    marginBottom: 20,
  },
  status: {
    alignItems: 'center',
    marginTop: 24,
  },
  statusText: {
    color: theme.textSecondary,
    fontSize: 15,
    marginBottom: 4,
    textAlign: 'center',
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
