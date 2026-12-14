import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { FeaturedListing } from '../../data/featuredCatalog';
import { theme } from '../../theme/theme';

/** Same cutting allowance used when wallpaper and flooring are billed. */
const WASTE_MARGIN_PERCENT = 10;

type SurfaceCalculatorProps = {
  listings: readonly FeaturedListing[];
  selectedId: string;
  measuredSqm: string;
  onSelect: (productId: string) => void;
  onChangeMeasuredSqm: (value: string) => void;
};

const SurfaceCalculator = ({
  listings,
  selectedId,
  measuredSqm,
  onSelect,
  onChangeMeasuredSqm,
}: SurfaceCalculatorProps) => {
  const selected = listings.find((item) => item.product.id === selectedId);
  const measured = parseSqm(measuredSqm);
  const quote = selected !== undefined && measured !== null ? quoteSurface(selected, measured) : null;

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>Surface materials</Text>
      <View style={styles.choices}>
        {listings.map((item) => {
          const active = item.product.id === selectedId;
          return (
            <TouchableOpacity
              key={item.product.id}
              style={[styles.choice, active && styles.choiceActive]}
              onPress={() => onSelect(item.product.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Apply ${item.product.title}`}
            >
              <View style={[styles.swatch, { backgroundColor: item.swatch }]} />
              <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                {item.product.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {selected !== undefined ? (
        <Text style={styles.pbr}>
          PBR · albedo {selected.swatch} · normal · roughness
        </Text>
      ) : null}
      <Text style={styles.label}>Wall or floor area (sqm)</Text>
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
  title: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  choices: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  choice: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  choiceActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  swatch: {
    borderRadius: 6,
    height: 18,
    width: 18,
  },
  choiceText: {
    color: theme.textPrimary,
    flexShrink: 1,
    fontWeight: '600',
  },
  choiceTextActive: {
    color: theme.surface,
  },
  pbr: {
    color: theme.textSecondary,
    fontSize: 12,
    marginBottom: 8,
  },
  label: {
    color: theme.textSecondary,
    fontSize: 13,
    marginBottom: 6,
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
