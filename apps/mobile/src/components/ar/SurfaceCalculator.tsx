import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { SurfaceKind } from '../../ar/roomScan';
import type { FeaturedListing } from '../../data/featuredCatalog';
import { theme } from '../../theme/theme';

/** Same cutting allowance used when wallpaper and flooring are billed. */
const WASTE_MARGIN_PERCENT = 10;

type SurfaceCalculatorProps = {
  /** The product chosen in the product pop-up, or `null` before one is picked. */
  product: FeaturedListing | null;
  measuredSqm: string;
  surfaceKind: SurfaceKind | null;
  /** Area the scan found for the selected product's surface, or `null` before any scan. */
  scannedSqm: number | null;
  /** True while `measuredSqm` mirrors the scan rather than a typed value. */
  usingScan: boolean;
  onChangeMeasuredSqm: (value: string) => void;
  onUseScan: () => void;
};

const SurfaceCalculator = ({
  product,
  measuredSqm,
  surfaceKind,
  scannedSqm,
  usingScan,
  onChangeMeasuredSqm,
  onUseScan,
}: SurfaceCalculatorProps) => {
  const measured = parseSqm(measuredSqm);
  const quote = product !== null && measured !== null ? quoteSurface(product, measured) : null;
  const surfaceWord = surfaceKind === 'floor' ? 'Floor' : 'Wall';

  return (
    <View style={styles.panel}>
      {product !== null ? (
        <>
          <View
            style={styles.product}
            accessible
            accessibilityLabel={`${product.product.title}, $${product.product.price.toFixed(2)} per square metre`}
          >
            <View style={[styles.swatch, { backgroundColor: product.swatch }]} />
            <Text style={styles.title} numberOfLines={1}>
              {product.product.title}
            </Text>
            <Text style={styles.price}>${product.product.price.toFixed(2)} / m²</Text>
          </View>
          <Text style={styles.pbr}>{materialNote(product)}</Text>
        </>
      ) : (
        <Text style={styles.pbr}>No product selected.</Text>
      )}
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {surfaceWord} area (sqm){usingScan && scannedSqm !== null ? ' · from scan' : ''}
        </Text>
        {!usingScan && scannedSqm !== null ? (
          <TouchableOpacity
            onPress={onUseScan}
            accessibilityRole="button"
            accessibilityLabel={`Use scanned area of ${scannedSqm.toFixed(1)} square meters`}
          >
            <Text style={styles.useScan}>Use scan ({scannedSqm.toFixed(1)})</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <TextInput
        value={measuredSqm}
        onChangeText={onChangeMeasuredSqm}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={theme.textSecondary}
        style={styles.input}
        accessibilityLabel="Area in square meters"
      />
      {quote !== null ? (
        <Text style={styles.quote}>
          {quote.billedSqm.toFixed(1)} sqm billed (+{WASTE_MARGIN_PERCENT}% waste) · {quote.total}
        </Text>
      ) : (
        <Text style={styles.quote}>Enter an area to calculate the material price.</Text>
      )}
    </View>
  );
};

const materialNote = ({ product, swatch }: FeaturedListing): string => {
  const maps = [
    product.texture_albedo_url !== null ? 'albedo' : null,
    product.texture_normal_url !== null ? 'normal' : null,
    product.texture_roughness_url !== null ? 'roughness' : null,
  ].filter((name): name is string => name !== null);
  return maps.length > 0 ? `PBR · ${maps.join(' · ')}` : `PBR · flat color ${swatch}`;
};

const parseSqm = (value: string): number | null => {
  const parsed = Number(value.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
};

const quoteSurface = (
  listing: FeaturedListing,
  measuredSqm: number,
): { billedSqm: number; total: string } => {
  const billedSqm = (measuredSqm * (100 + WASTE_MARGIN_PERCENT)) / 100;
  const cents = Math.round(Math.round(listing.product.price * 100) * billedSqm);
  return { billedSqm, total: formatPrice(cents) };
};

const formatPrice = (cents: number): string => {
  const [whole, fraction] = (cents / 100).toFixed(2).split('.');
  return `$${whole}.${fraction}`;
};

const styles = StyleSheet.create({
  panel: {
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
    padding: 12,
  },
  product: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  swatch: {
    borderColor: theme.border,
    borderRadius: 6,
    borderWidth: 1,
    height: 22,
    width: 22,
  },
  title: {
    color: theme.textPrimary,
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  price: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  pbr: {
    color: theme.textSecondary,
    fontSize: 12,
    marginBottom: 8,
  },
  labelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    color: theme.textSecondary,
    fontSize: 13,
  },
  useScan: {
    color: theme.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    color: theme.textPrimary,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  quote: {
    color: theme.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
});

export default SurfaceCalculator;
