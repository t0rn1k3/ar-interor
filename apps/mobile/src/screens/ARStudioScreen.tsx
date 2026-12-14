import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import CameraViewport from '../components/ar/CameraViewport';
import FurnitureControls from '../components/ar/FurnitureControls';
import StudioToolbar, { type StudioMode } from '../components/ar/StudioToolbar';
import SurfaceCalculator from '../components/ar/SurfaceCalculator';
import { FEATURED_CATEGORIES, FEATURED_LISTINGS, type FeaturedListing } from '../data/featuredCatalog';
import { theme } from '../theme/theme';

type ARStudioScreenProps = {
  onBack: () => void;
  onOpenCart: () => void;
  onOpenAIRedesign: () => void;
};

const surfaceCategoryIds = new Set(
  FEATURED_CATEGORIES.filter((category) => category.slug === 'wallpaper' || category.slug === 'flooring').map(
    (category) => category.id,
  ),
);

const FURNITURE: readonly FeaturedListing[] = FEATURED_LISTINGS.filter(
  (item) => item.product.unit_type === 'piece',
);

const SURFACES: readonly FeaturedListing[] = FEATURED_LISTINGS.filter((item) =>
  surfaceCategoryIds.has(item.product.category_id),
);

const ARStudioScreen = ({ onBack, onOpenCart, onOpenAIRedesign }: ARStudioScreenProps) => {
  const [mode, setMode] = useState<StudioMode>('furniture');
  const [furnitureId, setFurnitureId] = useState(FURNITURE[0]?.product.id ?? '');
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [surfaceId, setSurfaceId] = useState(SURFACES[0]?.product.id ?? '');
  const [measuredSqm, setMeasuredSqm] = useState('12');

  const placed = FURNITURE.find((item) => item.product.id === furnitureId);
  const surface = SURFACES.find((item) => item.product.id === surfaceId);

  return (
    <View style={styles.container}>
      <CameraViewport />

      {mode === 'furniture' && placed !== undefined ? (
        <View pointerEvents="none" style={styles.markerLayer}>
          <View
            style={[
              styles.marker,
              {
                backgroundColor: placed.swatch,
                transform: [{ scale }, { rotate: `${rotation}deg` }],
              },
            ]}
          >
            <Text style={styles.markerTitle}>{placed.product.title}</Text>
            <Text style={styles.markerMeta}>
              {scale.toFixed(1)}× · {rotation}°
            </Text>
          </View>
        </View>
      ) : null}

      {mode === 'surfaces' && surface !== undefined ? (
        <View
          pointerEvents="none"
          style={[styles.surfaceWash, { backgroundColor: surface.swatch }]}
        />
      ) : null}

      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.topButton}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to home"
        >
          <Text style={styles.topButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.topButton}
          onPress={onOpenCart}
          accessibilityRole="button"
          accessibilityLabel="Open cart"
        >
          <Text style={styles.topButtonText}>Cart</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.dock}>
        {mode === 'furniture' ? (
          <FurnitureControls
            listings={FURNITURE}
            selectedId={furnitureId}
            scale={scale}
            rotation={rotation}
            onSelect={setFurnitureId}
            onScale={setScale}
            onRotate={setRotation}
          />
        ) : (
          <SurfaceCalculator
            listings={SURFACES}
            selectedId={surfaceId}
            measuredSqm={measuredSqm}
            onSelect={setSurfaceId}
            onChangeMeasuredSqm={setMeasuredSqm}
          />
        )}
        <StudioToolbar mode={mode} onChangeMode={setMode} onOpenAIRedesign={onOpenAIRedesign} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.background,
    flex: 1,
  },
  markerLayer: {
    alignItems: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 72,
  },
  marker: {
    alignItems: 'center',
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    minWidth: 140,
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  markerTitle: {
    color: theme.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  markerMeta: {
    color: theme.textSecondary,
    marginTop: 4,
  },
  surfaceWash: {
    bottom: 0,
    height: '38%',
    left: 0,
    opacity: 0.55,
    position: 'absolute',
    right: 0,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 16,
    position: 'absolute',
    right: 16,
    top: 12,
  },
  topButton: {
    backgroundColor: 'rgba(248, 247, 244, 0.9)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  topButtonText: {
    color: theme.textPrimary,
    fontWeight: '700',
  },
  dock: {
    bottom: 16,
    left: 16,
    position: 'absolute',
    right: 16,
  },
});

export default ARStudioScreen;
