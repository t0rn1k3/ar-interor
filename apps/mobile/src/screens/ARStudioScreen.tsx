import { useCallback, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { buildRoomScan, summarizeScan, type DetectedPlane, type SurfaceKind } from '../ar/roomScan';
import CameraViewport from '../components/ar/CameraViewport';
import FurnitureControls from '../components/ar/FurnitureControls';
import FurnitureModelView from '../components/ar/FurnitureModelView';
import RoomScanPanel, { type SaveScanState } from '../components/ar/RoomScanPanel';
import RoomScanView, { useARSupport, type SurfaceMaterial } from '../components/ar/RoomScanView';
import StudioToolbar, { type StudioMode } from '../components/ar/StudioToolbar';
import SurfaceCalculator from '../components/ar/SurfaceCalculator';
import { useStudioState } from '../state/StudioState';
import { bundledModelFor } from '../three/models';
import { theme } from '../theme/theme';

type ARStudioScreenProps = {
  onBack: () => void;
  onOpenCart: () => void;
  onOpenAIRedesign: () => void;
};

const SURFACE_KIND_BY_SLUG: Readonly<Record<string, SurfaceKind>> = {
  wallpaper: 'wall',
  flooring: 'floor',
};

const ARStudioScreen = ({ onBack, onOpenCart, onOpenAIRedesign }: ARStudioScreenProps) => {
  const { catalog, roomScan, saveRoomScan } = useStudioState();
  const arSupport = useARSupport();
  const [mode, setMode] = useState<StudioMode>('furniture');
  const [furnitureId, setFurnitureId] = useState('');
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [surfaceId, setSurfaceId] = useState('');
  const [typedSqm, setTypedSqm] = useState('12');
  const [usingScan, setUsingScan] = useState(true);
  const [planes, setPlanes] = useState<DetectedPlane[]>([]);
  const [saveState, setSaveState] = useState<SaveScanState>({ status: 'idle' });

  const { furniture, surfaces, kindByCategoryId } = useMemo(() => {
    const kinds = new Map<string, SurfaceKind>();
    for (const category of catalog.categories) {
      const kind = SURFACE_KIND_BY_SLUG[category.slug];
      if (kind !== undefined) {
        kinds.set(category.id, kind);
      }
    }
    return {
      furniture: catalog.listings.filter((item) => item.product.unit_type === 'piece'),
      surfaces: catalog.listings.filter((item) => kinds.has(item.product.category_id)),
      kindByCategoryId: kinds,
    };
  }, [catalog]);

  // Falls back to the first item so a selection exists as soon as the catalog arrives.
  const placed = furniture.find((item) => item.product.id === furnitureId) ?? furniture[0];
  const surface = surfaces.find((item) => item.product.id === surfaceId) ?? surfaces[0];
  const placedModel = placed === undefined ? null : bundledModelFor(placed.product);
  const surfaceKind = surface === undefined ? null : (kindByCategoryId.get(surface.product.category_id) ?? null);

  const material = useMemo<SurfaceMaterial | null>(
    () =>
      surface === undefined
        ? null
        : {
            key: surface.product.id,
            albedoUrl: surface.product.texture_albedo_url,
            normalUrl: surface.product.texture_normal_url,
            roughnessUrl: surface.product.texture_roughness_url,
            color: surface.swatch,
          },
    [surface],
  );

  // Planes found in this session win; otherwise the last saved scan still feeds the calculator.
  const live = planes.length > 0;
  const summary = useMemo(() => summarizeScan(planes), [planes]);
  const floorSqm = live ? summary.areaSqm : (roomScan?.area_sqm ?? null);
  const wallSqm = live ? summary.wallAreaSqm : (roomScan?.wall_area_sqm ?? null);
  const scannedSqm = surfaceKind === 'floor' ? floorSqm : surfaceKind === 'wall' ? wallSqm : null;
  const scanDrivesArea = usingScan && scannedSqm !== null;
  const measuredSqm = scanDrivesArea ? scannedSqm.toFixed(1) : typedSqm;

  const onPlanesChange = useCallback((next: DetectedPlane[]) => {
    setPlanes(next);
    setSaveState((current) => (current.status === 'saved' ? { status: 'idle' } : current));
  }, []);

  const onChangeMeasuredSqm = (value: string) => {
    setTypedSqm(value);
    setUsingScan(false);
  };

  const onSaveScan = async () => {
    const roomName = `Room scan ${new Date().toLocaleDateString()}`;
    setSaveState({ status: 'saving' });
    try {
      await saveRoomScan(buildRoomScan(roomName, planes, Platform.OS === 'ios' ? 'arkit' : 'arcore'));
      setSaveState({ status: 'saved', roomName });
    } catch (error) {
      setSaveState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not save the room scan.',
      });
    }
  };

  const scanning = mode === 'surfaces' && arSupport === 'supported';

  return (
    <View style={styles.container}>
      {scanning ? (
        <RoomScanView activeKind={surfaceKind} material={material} onPlanesChange={onPlanesChange} />
      ) : mode === 'surfaces' && arSupport === 'checking' ? null : (
        <CameraViewport />
      )}

      {mode === 'furniture' && placed !== undefined && placedModel !== null ? (
        <FurnitureModelView
          assetModule={placedModel}
          title={placed.product.title}
          scale={scale}
          rotation={rotation}
        />
      ) : null}

      {mode === 'surfaces' && arSupport === 'unsupported' && surface !== undefined ? (
        <View
          pointerEvents="none"
          style={[styles.surfaceWash, { backgroundColor: surface.swatch }]}
        />
      ) : null}

      <View style={styles.top}>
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
        {mode === 'surfaces' ? (
          <RoomScanPanel
            support={arSupport}
            floorSqm={floorSqm}
            wallSqm={wallSqm}
            live={live}
            saveState={saveState}
            onSave={onSaveScan}
          />
        ) : null}
      </View>

      <View style={styles.dock}>
        {mode === 'furniture' ? (
          <FurnitureControls
            listings={furniture}
            selectedId={placed?.product.id ?? ''}
            scale={scale}
            rotation={rotation}
            onSelect={setFurnitureId}
            onScale={setScale}
            onRotate={setRotation}
          />
        ) : (
          <SurfaceCalculator
            listings={surfaces}
            selectedId={surface?.product.id ?? ''}
            measuredSqm={measuredSqm}
            surfaceKind={surfaceKind}
            scannedSqm={scannedSqm}
            usingScan={scanDrivesArea}
            onSelect={setSurfaceId}
            onChangeMeasuredSqm={onChangeMeasuredSqm}
            onUseScan={() => setUsingScan(true)}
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
  surfaceWash: {
    bottom: 0,
    height: '38%',
    left: 0,
    opacity: 0.55,
    position: 'absolute',
    right: 0,
  },
  top: {
    gap: 10,
    left: 16,
    position: 'absolute',
    right: 16,
    top: 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
