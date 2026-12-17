import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { SurfaceKind } from '../../ar/roomScan';
import type { SurfaceProduct } from '../../data/surfaceProducts';
import { theme } from '../../theme/theme';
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
  return (
    <PickerSheet
      visible={visible}
      title={kind === 'floor' ? 'Choose a floor finish' : 'Choose a wall finish'}
      subtitle="Prices are per square metre"
      backLabel="Back to surface choice"
      onBack={onBack}
    >
      <ScrollView style={styles.list} contentContainerStyle={pickerStyles.options}>
        {products.map((item) => {
          const active = item.product.id === selectedId;
          return (
            <TouchableOpacity
              key={item.product.id}
              style={[styles.row, active && styles.rowActive]}
              onPress={() => onSelect(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Apply ${item.product.title}, $${item.product.price.toFixed(2)} per square metre`}
            >
              <View style={[styles.swatch, { backgroundColor: item.swatch }]} />
              <Text style={styles.name} numberOfLines={1}>
                {item.product.title}
              </Text>
              <Text style={styles.price}>${item.product.price.toFixed(2)} / m²</Text>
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
  swatch: {
    borderColor: theme.border,
    borderRadius: 8,
    borderWidth: 1,
    height: 32,
    width: 32,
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
