import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import type { SurfaceKind } from '../../ar/roomScan';
import type { SurfaceProduct } from '../../data/surfaceProducts';
import { useI18n } from '../../i18n/I18nProvider';
import { theme } from '../../theme/theme';
import PatternSwatch from './PatternSwatch';
import PickerSheet, { pickerStyles } from './PickerSheet';

type SurfaceProductPickerProps = {
  visible: boolean;
  kind: SurfaceKind | null;
  products: readonly SurfaceProduct[];
  selectedId: string | null;
  onSelect: (product: SurfaceProduct) => void;
  onBack: () => void;
};

const SurfaceProductPicker = ({
  visible,
  kind,
  products,
  selectedId,
  onSelect,
  onBack,
}: SurfaceProductPickerProps) => {
  const { t, productTitle } = useI18n();

  return (
    <PickerSheet
      visible={visible}
      title={kind === 'floor' ? t('productPicker.floorTitle') : t('productPicker.wallTitle')}
      subtitle={t('productPicker.subtitle')}
      backLabel={t('productPicker.back')}
      onBack={onBack}
    >
      <ScrollView style={styles.list} contentContainerStyle={pickerStyles.options}>
        {products.map((item) => {
          const active = item.product.id === selectedId;
          const title = productTitle(item.product.id, item.product.title);
          const price = `$${item.product.price.toFixed(2)}`;
          return (
            <TouchableOpacity
              key={item.product.id}
              style={[styles.row, active && styles.rowActive]}
              onPress={() => onSelect(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t('productPicker.apply', { title, price })}
            >
              <PatternSwatch swatch={item.swatch} pattern={item.pattern} size={32} />
              <Text style={styles.name} numberOfLines={1}>
                {title}
              </Text>
              <Text style={styles.price}>{t('productPicker.perSqm', { price })}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </PickerSheet>
  );
};

const styles = StyleSheet.create({
  list: {
    flexGrow: 0,
  },
  row: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: theme.borderRadius,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowActive: {
    borderColor: theme.primary,
    borderWidth: 2,
  },
  name: {
    color: theme.textPrimary,
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  price: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default SurfaceProductPicker;
