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
import LanguageSwitch from '../components/LanguageSwitch';
import { useI18n } from '../i18n/I18nProvider';
import { theme } from '../theme/theme';
import { useStudioState } from '../state/StudioState';

type CartScreenProps = {
  onBack: () => void;
  onContinueShopping: () => void;
};

const CartScreen = ({ onBack, onContinueShopping }: CartScreenProps) => {
  const { items, changeQuantity, lastOrder, placeOrder } = useStudioState();
  const { t, te, productTitle, unitName } = useI18n();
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
      setError(err instanceof Error ? err.message : t('cart.placeOrderFailed'));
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
          accessibilityLabel={t('cart.goBack')}
        >
          <Text style={styles.backText}>{t('common.back')}</Text>
        </TouchableOpacity>
        <Text style={styles.headerText}>{t('cart.title')}</Text>
        <View style={styles.headerSpacer} />
        <LanguageSwitch />
      </View>

      <ScrollView contentContainerStyle={styles.contentContainer}>
        {items.length === 0 && lastOrder === null ? (
          <Text style={styles.emptyText}>{t('cart.empty')}</Text>
        ) : null}
        {items.length === 0 && lastOrder !== null ? (
          <View style={styles.receipt}>
            <Text style={styles.receiptTitle}>{t('cart.orderPlaced')}</Text>
            <Text style={styles.receiptStatus}>{t('cart.statusPending')}</Text>
            {lastOrder.items.map((item) => (
              <View key={item.product_id} style={styles.receiptLine}>
                <Text style={styles.cartItemTitle}>{productTitle(item.product_id, item.title)}</Text>
                <Text style={styles.receiptMeta}>{formatOrderQuantity(item, t, unitName)}</Text>
                <Text style={styles.lineTotal}>{formatPrice(orderLineCents(item))}</Text>
              </View>
            ))}
            <Text style={styles.totalPriceText}>
              {t('common.total', {
                price: formatPrice(lastOrder.items.reduce((sum, item) => sum + orderLineCents(item), 0)),
              })}
            </Text>
            <TouchableOpacity
              style={[styles.checkoutButton, styles.receiptButton]}
              onPress={onContinueShopping}
              accessibilityRole="button"
              accessibilityLabel={t('cart.continueShopping')}
            >
              <Text style={styles.checkoutButtonText}>{t('cart.continueShopping')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {items.map((item) => {
          const title = productTitle(item.id, item.title);
          return (
            <View key={item.id} style={styles.cartItem}>
              <View style={[styles.cartItemImage, { backgroundColor: item.swatch }]} />
              <View style={styles.cartItemDetails}>
                <Text style={styles.cartItemTitle}>{title}</Text>
                <Text style={styles.cartItemPrice}>
                  {formatPrice(Math.round(item.unitPrice * 100))}/{unitName(item.unitType)}
                </Text>
                <View style={styles.quantitySelector}>
                  <TouchableOpacity
                    style={[
                      styles.quantityButton,
                      item.quantity <= 1 && styles.quantityButtonDisabled,
                    ]}
                    onPress={() => changeQuantity(item.id, -1)}
                    disabled={item.quantity <= 1}
                    accessibilityLabel={t('cart.decreaseQuantity', { title })}
                  >
                    <Text style={styles.quantityButtonText}>-</Text>
                  </TouchableOpacity>
                  <Text style={styles.quantityText}>
                    {item.quantity} {unitName(item.unitType)}
                  </Text>
                  <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => changeQuantity(item.id, 1)}
                    accessibilityLabel={t('cart.increaseQuantity', { title })}
                  >
                    <Text style={styles.quantityButtonText}>+</Text>
                  </TouchableOpacity>
                </View>
                {item.unitType === 'sqm' && (
                  <Text style={styles.wasteNote}>
                    {t('cart.wasteMargin', {
                      percent: WASTE_MARGIN_PERCENT,
                      quantity: billedQuantity(item).toFixed(1),
                    })}
                  </Text>
                )}
                <Text style={styles.lineTotal}>{formatPrice(lineTotalCents(item))}</Text>
              </View>
            </View>
          );
        })}

        {items.length > 0 ? (
          <>
            <View style={styles.totalPrice}>
              <Text style={styles.totalPriceText}>{t('common.total', { price: formatPrice(totalCents) })}</Text>
            </View>
            <TouchableOpacity
              style={[styles.checkoutButton, submitting && styles.checkoutButtonDisabled]}
              onPress={checkout}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel={t('cart.checkoutA11y', { price: formatPrice(totalCents) })}
              accessibilityState={{ busy: submitting, disabled: submitting }}
            >
              {submitting ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.checkoutButtonText}>{t('cart.checkout')}</Text>
              )}
            </TouchableOpacity>
            {error !== null ? <Text style={styles.errorText}>{te(error)}</Text> : null}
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
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  headerSpacer: {
    flex: 1,
  },
  backText: {
    color: theme.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  headerText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: theme.textPrimary,
    flexShrink: 1,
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

const formatOrderQuantity = (
  item: OrderItem,
  t: (key: string, vars?: Record<string, string | number>) => string,
  unitName: (unit: OrderItem['unit_type']) => string,
): string =>
  item.unit_type === 'sqm'
    ? t('cart.billedSqm', { quantity: item.quantity.toFixed(1) })
    : `${item.quantity} ${unitName(item.unit_type)}`;

const orderLineCents = (item: OrderItem): number =>
  Math.round(Math.round(item.unit_price * 100) * item.quantity);

export default CartScreen;
