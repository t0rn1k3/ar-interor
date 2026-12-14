import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { FeaturedListing } from '../../data/featuredCatalog';
import { theme } from '../../theme/theme';

type FurnitureControlsProps = {
  listings: readonly FeaturedListing[];
  selectedId: string;
  scale: number;
  rotation: number;
  onSelect: (productId: string) => void;
  onScale: (scale: number) => void;
  onRotate: (rotation: number) => void;
};

const MIN_SCALE = 0.5;
const MAX_SCALE = 2;
const SCALE_STEP = 0.1;
const ROTATE_STEP = 15;

const FurnitureControls = ({
  listings,
  selectedId,
  scale,
  rotation,
  onSelect,
  onScale,
  onRotate,
}: FurnitureControlsProps) => {
  const selected = listings.find((item) => item.product.id === selectedId);

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>3D placement</Text>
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
              accessibilityLabel={`Place ${item.product.title}`}
            >
              <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                {item.product.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.row}>
        <Text style={styles.meta}>Scale {scale.toFixed(1)}×</Text>
        <Stepper
          label={`Decrease scale of ${selected?.product.title ?? 'furniture'}`}
          symbol="−"
          onPress={() => onScale(roundTenth(Math.max(MIN_SCALE, scale - SCALE_STEP)))}
        />
        <Stepper
          label={`Increase scale of ${selected?.product.title ?? 'furniture'}`}
          symbol="+"
          onPress={() => onScale(roundTenth(Math.min(MAX_SCALE, scale + SCALE_STEP)))}
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.meta}>Rotate {rotation}°</Text>
        <Stepper
          label={`Rotate ${selected?.product.title ?? 'furniture'} left`}
          symbol="↺"
          onPress={() => onRotate(wrapRotation(rotation - ROTATE_STEP))}
        />
        <Stepper
          label={`Rotate ${selected?.product.title ?? 'furniture'} right`}
          symbol="↻"
          onPress={() => onRotate(wrapRotation(rotation + ROTATE_STEP))}
        />
      </View>
    </View>
  );
};

const roundTenth = (value: number): number => Math.round(value * 10) / 10;

const wrapRotation = (value: number): number => ((value % 360) + 360) % 360;

type StepperProps = {
  label: string;
  symbol: string;
  onPress: () => void;
};

const Stepper = ({ label, symbol, onPress }: StepperProps) => {
  return (
    <TouchableOpacity
      style={styles.stepper}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.stepperText}>{symbol}</Text>
    </TouchableOpacity>
  );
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
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  choice: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  choiceActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  choiceText: {
    color: theme.textPrimary,
    fontWeight: '600',
  },
  choiceTextActive: {
    color: theme.surface,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  meta: {
    color: theme.textSecondary,
    flex: 1,
    fontSize: 14,
  },
  stepper: {
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  stepperText: {
    color: theme.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
});

export default FurnitureControls;
