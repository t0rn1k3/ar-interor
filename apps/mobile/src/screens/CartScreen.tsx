import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { useState } from 'react';
import type { UnitType } from '@ar-interior/shared-types';
import { theme } from '../theme/theme';

/** Extra material billed for per-sqm products (wallpaper, flooring) to cover cutting waste. */
const WASTE_MARGIN_PERCENT = 10;

interface CartItem {
  id: string;
  title: string;
  imageUrl: string;
  unitPrice: number;
  unitType: UnitType;
  /** Pieces, or measured square meters for `sqm` products (before waste margin). */
  quantity: number;
}

const INITIAL_ITEMS: CartItem[] = [
  {
    id: 'wallpaper-1',
    title: 'Scandinavian Wallpaper',
    imageUrl: 'https://example.com/wallpaper1.jpg',
    unitPrice: 19.99,
    unitType: 'sqm',
    quantity: 10,
  },
  {
    id: 'sofa-1',
    title: 'Minimalist Sofa',
    imageUrl: 'https://example.com/sofa1.jpg',
    unitPrice: 499.99,
    unitType: 'piece',
    quantity: 1,
  },
];

/** Quantity actually charged: sqm products include the waste margin. */
const billedQuantity = (item: CartItem): number =>
  item.unitType === 'sqm'
    ? (item.quantity * (100 + WASTE_MARGIN_PERCENT)) / 100
    : item.quantity;

/** Line total in integer cents, so sums never pick up floating-point drift. */
const lineTotalCents = (item: CartItem): number =>
  Math.round(Math.round(item.unitPrice * 100) * billedQuantity(item));

const formatPrice = (cents: number): string => {
  const [whole, fraction] = (cents / 100).toFixed(2).split('.');
  return `$${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
};

type CartScreenProps = {
  onBack: () => void;
};

const CartScreen = ({ onBack }: CartScreenProps) => {
  const [items, setItems] = useState<CartItem[]>(INITIAL_ITEMS);

  const changeQuantity = (id: string, delta: number) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item
      )
    );
  };

  const totalCents = items.reduce((sum, item) => sum + lineTotalCents(item), 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerText}>Your Cart</Text>
      </View>

      <ScrollView contentContainerStyle={styles.contentContainer}>
        {items.map((item) => (
          <View key={item.id} style={styles.cartItem}>
            <Image source={{ uri: item.imageUrl }} style={styles.cartItemImage} />
            <View style={styles.cartItemDetails}>
              <Text style={styles.cartItemTitle}>{item.title}</Text>
              <Text style={styles.cartItemPrice}>
                {formatPrice(Math.round(item.unitPrice * 100))}/{item.unitType}
              </Text>
              <View style={styles.quantitySelector}>
                <TouchableOpacity
                  style={[
                    styles.quantityButton,
                    item.quantity <= 1 && styles.quantityButtonDisabled,
                  ]}
                  onPress={() => changeQuantity(item.id, -1)}
                  disabled={item.quantity <= 1}
                  accessibilityLabel={`Decrease ${item.title} quantity`}
                >
                  <Text style={styles.quantityButtonText}>-</Text>
                </TouchableOpacity>
                <Text style={styles.quantityText}>
                  {item.quantity} {item.unitType}
                </Text>
                <TouchableOpacity
                  style={styles.quantityButton}
                  onPress={() => changeQuantity(item.id, 1)}
                  accessibilityLabel={`Increase ${item.title} quantity`}
                >
                  <Text style={styles.quantityButtonText}>+</Text>
                </TouchableOpacity>
              </View>
              {item.unitType === 'sqm' && (
                <Text style={styles.wasteNote}>
                  +{WASTE_MARGIN_PERCENT}% waste margin: {billedQuantity(item).toFixed(1)} sqm billed
                </Text>
              )}
              <Text style={styles.lineTotal}>{formatPrice(lineTotalCents(item))}</Text>
            </View>
          </View>
        ))}

        <View style={styles.totalPrice}>
          <Text style={styles.totalPriceText}>Total: {formatPrice(totalCents)}</Text>
        </View>

        <TouchableOpacity style={styles.checkoutButton}>
          <Text style={styles.checkoutButtonText}>Checkout</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  backText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  headerText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.textPrimary,
  },
  contentContainer: {
    padding: 16,
  },
  cartItem: {
    flexDirection: 'row',
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    padding: 8,
    marginBottom: 16,
  },
  cartItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 12,
  },
  cartItemDetails: {
    flex: 1,
  },
  cartItemTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: theme.textPrimary,
    marginBottom: 4,
  },
  cartItemPrice: {
    color: theme.textSecondary,
    marginBottom: 8,
  },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityButton: {
    backgroundColor: theme.surface,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: theme.border,
    marginRight: 4,
    marginLeft: 4,
  },
  quantityButtonDisabled: {
    opacity: 0.4,
  },
  quantityButtonText: {
    color: theme.textPrimary,
    fontWeight: 'bold',
  },
  quantityText: {
    color: theme.textPrimary,
  },
  wasteNote: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 8,
  },
  lineTotal: {
    color: theme.textPrimary,
    fontWeight: 'bold',
    textAlign: 'right',
    marginTop: 8,
  },
  totalPrice: {
    backgroundColor: theme.surface,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 16,
  },
  totalPriceText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: theme.textPrimary,
    textAlign: 'right',
  },
  checkoutButton: {
    backgroundColor: theme.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default CartScreen;
