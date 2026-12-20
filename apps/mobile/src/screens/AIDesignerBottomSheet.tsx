import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AIBundle } from '@ar-interior/shared-types';
import { DESIGN_STYLES, listingsForBundle, type DesignStyle } from '../data/aiBundles';
import { useI18n } from '../i18n/I18nProvider';
import { useStudioState, type CartLine } from '../state/StudioState';
import { theme } from '../theme/theme';

type AIDesignerBottomSheetProps = {
  onAddedToCart: () => void;
};

const AIDesignerBottomSheet = ({ onAddedToCart }: AIDesignerBottomSheetProps) => {
  const { credits, catalog, generateBundle, addLines } = useStudioState();
  const { t, te, productTitle, styleName, bundleTitle } = useI18n();
  const [style, setStyle] = useState<DesignStyle>('scandinavian');
  const [generated, setGenerated] = useState<Partial<Record<DesignStyle, AIBundle>>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bundle = generated[style];
  const listings = bundle === undefined ? [] : listingsForBundle(bundle, catalog.listings);
  const outOfCredits = credits !== null && credits < 1;

  const selectStyle = (next: DesignStyle) => {
    setStyle(next);
    setError(null);
  };

  const generate = async () => {
    if (generated[style] !== undefined || pending) {
      return;
    }
    const requested = style;
    setPending(true);
    setError(null);
    try {
      const result = await generateBundle(requested);
      setGenerated((current) => ({ ...current, [requested]: result }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('ai.generateFailed'));
    } finally {
      setPending(false);
    }
  };

  const addAll = () => {
    const lines: CartLine[] = listings.map((item) => ({
      id: item.product.id,
      title: item.product.title,
      swatch: item.swatch,
      unitPrice: item.product.price,
      unitType: item.product.unit_type,
      quantity: item.product.unit_type === 'sqm' ? 10 : 1,
    }));
    addLines(lines);
    onAddedToCart();
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.credits}>
        {credits === null ? t('credits.loadingEllipsis') : t('credits.left', { count: credits })}
      </Text>
      <Text style={styles.label}>{t('ai.chooseStyle')}</Text>
      <View style={styles.stylesRow}>
        {DESIGN_STYLES.map((option) => {
          const selected = option.id === style;
          const label = styleName(option.id);
          return (
            <TouchableOpacity
              key={option.id}
              style={[styles.styleOption, selected && styles.styleOptionSelected]}
              onPress={() => selectStyle(option.id)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
            >
              <Text style={[styles.styleOptionText, selected && styles.styleOptionTextSelected]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {bundle === undefined ? (
        <>
          <TouchableOpacity
            style={[
              styles.primaryButton,
              (outOfCredits || pending) && styles.primaryButtonDisabled,
            ]}
            onPress={generate}
            disabled={outOfCredits || pending}
            accessibilityRole="button"
            accessibilityLabel={t('ai.spendCredit')}
            accessibilityState={{ busy: pending, disabled: outOfCredits || pending }}
          >
            {pending ? (
              <ActivityIndicator color={theme.surface} />
            ) : (
              <Text style={styles.primaryButtonText}>
                {outOfCredits ? t('ai.noCredits') : t('ai.spendCredit')}
              </Text>
            )}
          </TouchableOpacity>
          {error !== null ? <Text style={styles.error}>{te(error)}</Text> : null}
        </>
      ) : (
        <View style={styles.bundle}>
          <Text style={styles.bundleTitle}>{bundleTitle(style, bundle.title)}</Text>
          {listings.map((item) => (
            <Text key={item.product.id} style={styles.bundleLine}>
              {productTitle(item.product.id, item.product.title)}
            </Text>
          ))}
          <Text style={styles.bundlePrice}>{t('common.totalPlain', { price: `$${bundle.total_price.toFixed(2)}` })}</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={addAll}
            accessibilityRole="button"
            accessibilityLabel={t('ai.addAll')}
          >
            <Text style={styles.primaryButtonText}>{t('ai.addAll')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  credits: {
    color: theme.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  label: {
    color: theme.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  stylesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  styleOption: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  styleOptionSelected: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  styleOptionText: {
    color: theme.textPrimary,
    fontWeight: '700',
  },
  styleOptionTextSelected: {
    color: theme.surface,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: theme.primary,
    borderRadius: 12,
    paddingVertical: 14,
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: theme.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  error: {
    color: theme.textSecondary,
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
  bundle: {
    backgroundColor: theme.background,
    borderColor: theme.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  bundleTitle: {
    color: theme.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  bundleLine: {
    color: theme.textSecondary,
    fontSize: 15,
    marginBottom: 4,
  },
  bundlePrice: {
    color: theme.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 14,
    marginTop: 8,
  },
});

export default AIDesignerBottomSheet;
