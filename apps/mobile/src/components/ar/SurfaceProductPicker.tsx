import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { SurfaceKind } from '../../ar/roomScan';
import { isPaint, type SurfaceProduct, type WallFinish } from '../../data/surfaceProducts';
import { useI18n } from '../../i18n/I18nProvider';
import { theme } from '../../theme/theme';
import PatternSwatch from './PatternSwatch';
import PickerSheet, { pickerStyles } from './PickerSheet';

type SurfaceProductPickerProps = {
  visible: boolean;
  kind: SurfaceKind | null;
  finish: WallFinish | null;
  products: readonly SurfaceProduct[];
  selectedId: string | null;
  onSelect: (product: SurfaceProduct) => void;
  onBack: () => void;
};

const SurfaceProductPicker = ({
  visible,
  kind,
  finish,
  products,
  selectedId,
  onSelect,
  onBack,
}: SurfaceProductPickerProps) => {
  const { t, productTitle } = useI18n();
  const paints = kind === 'wall' && finish === 'paint';
  const title =
    kind === 'floor'
      ? t('productPicker.floorTitle')
      : paints
        ? t('productPicker.paintTitle')
        : t('productPicker.wallpaperTitle');
  const subtitle = paints ? t('productPicker.paintSubtitle') : t('productPicker.subtitle');

  return (
    <PickerSheet
      visible={visible}
      title={title}
      subtitle={subtitle}
      backLabel={finish === null ? t('productPicker.back') : t('productPicker.backToFinish')}
      onBack={onBack}
    >
      <ScrollView style={styles.list} contentContainerStyle={pickerStyles.options}>
        {products.map((item) => {
          const active = item.product.id === selectedId;
          const name = productTitle(item.product.id, item.product.title);
          const price = `$${item.product.price.toFixed(2)}`;
          const hex = item.swatch.toUpperCase();
          const paint = isPaint(item);
          return (
            <TouchableOpacity
              key={item.product.id}
              style={[styles.row, active && styles.rowActive]}
              onPress={() => onSelect(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={
                paint
                  ? t('productPicker.applyPaint', { title: name, hex, price })
                  : t('productPicker.apply', { title: name, price })
              }
            >
              <PatternSwatch swatch={item.swatch} pattern={item.pattern} size={32} />
              <View style={styles.copy}>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
                {paint ? <Text style={styles.hex}>{hex}</Text> : null}
              </View>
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
    maxHeight: 360,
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
  copy: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  hex: {
    color: theme.textSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.4,
  },
  price: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default SurfaceProductPicker;
