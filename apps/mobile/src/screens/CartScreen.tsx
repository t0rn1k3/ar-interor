import { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import type { OrderItem } from '@ar-interior/shared-types';
import { billedQuantity, formatPrice, lineTotalCents, WASTE_MARGIN_PERCENT } from '../cart/pricing';
import { theme } from '../theme/theme';
import { useStudioState } from '../state/StudioState';

type CartScreenProps = {
  onBack: () => void;
  onContinueShopping: () => void;
};

const CartScreen = ({ onBack, onContinueShopping }: CartScreenProps) => {
  const { items, changeQuantity, lastOrder, placeOrder } = useStudioState();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalCents = items.reduce((sum, item) => sum + lineTotalCents(item), 0);

  const checkout = async () => {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await placeOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place the order.');
    } finally {
      setSubmitting(false);
    }
  };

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
        {items.length === 0 && lastOrder === null ? (
          <Text style={styles.emptyText}>Your cart is empty.</Text>
        ) : null}
        {items.length === 0 && lastOrder !== null ? (
          <View style={styles.receipt}>
            <Text style={styles.receiptTitle}>Order placed</Text>
            <Text style={styles.receiptStatus}>Status: Pending</Text>
            {lastOrder.items.map((item) => (
              <View key={item.product_id} style={styles.receiptLine}>
                <Text style={styles.cartItemTitle}>{item.title}</Text>
                <Text style={styles.receiptMeta}>{formatOrderQuantity(item)}</Text>
                <Text style={styles.lineTotal}>{formatPrice(orderLineCents(item))}</Text>
              </View>
            ))}
            <Text style={styles.totalPriceText}>
              Total:{' '}
              {formatPrice(lastOrder.items.reduce((sum, item) => sum + orderLineCents(item), 0))}
            </Text>
            <TouchableOpacity
              style={[styles.checkoutButton, styles.receiptButton]}
              onPress={onContinueShopping}
              accessibilityRole="button"
              accessibilityLabel="Continue shopping"
            >
              <Text style={styles.checkoutButtonText}>Continue shopping</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {items.map((item) => (
          <View key={item.id} style={styles.cartItem}>
            <View style={[styles.cartItemImage, { backgroundColor: item.swatch }]} />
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

        {items.length > 0 ? (
          <>
            <View style={styles.totalPrice}>
              <Text style={styles.totalPriceText}>Total: {formatPrice(totalCents)}</Text>
            </View>
            <TouchableOpacity
              style={[styles.checkoutButton, submitting && styles.checkoutButtonDisabled]}
              onPress={checkout}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={`Checkout ${formatPrice(totalCents)}`}
              accessibilityState={{ busy: submitting, disabled: submitting }}
            >
              {submitting ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.checkoutButtonText}>Checkout</Text>
              )}
            </TouchableOpacity>
            {error !== null ? <Text style={styles.errorText}>{error}</Text> : null}
          </>
        ) : null}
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
  emptyText: {
    color: theme.textSecondary,
    fontSize: 16,
    marginBottom: 16,
  },
  receipt: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  receiptTitle: {
    color: theme.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  receiptStatus: {
    color: theme.primary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 16,
  },
  receiptLine: {
    borderTopColor: theme.border,
    borderTopWidth: 1,
    paddingVertical: 10,
  },
  receiptMeta: {
    color: theme.textSecondary,
    marginTop: 2,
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
  checkoutButtonDisabled: {
    opacity: 0.6,
  },
  errorText: {
    color: theme.textSecondary,
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
  },
  receiptButton: {
    marginTop: 16,
  },
  checkoutButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

const formatOrderQuantity = (item: OrderItem): string =>
  item.unit_type === 'sqm'
    ? `${item.quantity.toFixed(1)} sqm billed`
    : `${item.quantity} ${item.unit_type}`;

const orderLineCents = (item: OrderItem): number =>
  Math.round(Math.round(item.unit_price * 100) * item.quantity);

export default CartScreen;
