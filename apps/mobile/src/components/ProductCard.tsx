import { StyleSheet, Text, View } from 'react-native';
import type { Product } from '@ar-interior/shared-types';
import { useI18n } from '../i18n/I18nProvider';
import { theme } from '../theme/theme';

type ProductCardProps = {
  product: Product;
  swatch: string;
};

const formatPrice = (price: number): string => {
  const cents = Math.round(price * 100);
  const [whole, fraction] = (cents / 100).toFixed(2).split('.');
  return `$${whole}.${fraction}`;
};

const ProductCard = ({ product, swatch }: ProductCardProps) => {
  const { productTitle, unitName } = useI18n();

  return (
    <View style={styles.card}>
      <View style={[styles.swatch, { backgroundColor: swatch }]} />
      <Text style={styles.title}>{productTitle(product.id, product.title)}</Text>
      <Text style={styles.price}>
        {formatPrice(product.price)}/{unitName(product.unit_type)}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    marginBottom: 12,
    padding: 8,
    shadowColor: theme.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    width: '48%',
  },
  swatch: {
    borderRadius: 12,
    height: 120,
    marginBottom: 10,
    width: '100%',
  },
  title: {
    color: theme.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  price: {
    color: theme.textSecondary,
    fontSize: 14,
  },
});

export default ProductCard;
