import type { RoomMeasurement } from '@ar-interior/shared-types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  buildMeasuredRoomScan,
  buildRoomScan,
  summarizeScan,
  type DetectedPlane,
  type SurfaceKind,
} from '../ar/roomScan';
import CameraViewport from '../components/ar/CameraViewport';
import FurnitureControls from '../components/ar/FurnitureControls';
import FurnitureModelView from '../components/ar/FurnitureModelView';
import RoomMeasurePanel from '../components/ar/RoomMeasurePanel';
import RoomMeasureRecorder from '../components/ar/RoomMeasureRecorder';
import RoomScanPanel, { type AreaSource, type SaveScanState } from '../components/ar/RoomScanPanel';
import type { SurfaceMaterial } from '../components/ar/RoomScanView';
import StudioToolbar, { type StudioMode } from '../components/ar/StudioToolbar';
import SurfaceCalculator from '../components/ar/SurfaceCalculator';
import { measureRoomVideo, type RoomMeasureStage } from '../services/roomMeasure';
import { useStudioState } from '../state/StudioState';
import { bundledModelFor } from '../three/models';
import { theme } from '../theme/theme';

type ARStudioScreenProps = {
  onBack: () => void;
  onOpenCart: () => void;
  onOpenAIRedesign: () => void;
};

type MeasureState =
  | { status: 'idle' }
  | { status: RoomMeasureStage }
  | { status: 'done' }
  | { status: 'error'; message: string };

const SURFACE_KIND_BY_SLUG: Readonly<Record<string, SurfaceKind>> = {
  wallpaper: 'wall',
  flooring: 'floor',
};

// Keeps the recorder's button clear of the studio toolbar.
const TOOLBAR_CLEARANCE = 96;

type ARSupport = 'checking' | 'supported' | 'unsupported';

// The wall scanner is a native module Expo Go does not include. Load it only
// for Surfaces mode, so Measure mode can run in Expo Go on a phone.
const useARSupport = (enabled: boolean): ARSupport => {
  const [support, setSupport] = useState<ARSupport>('checking');

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    let pending: Promise<{ isARSupported: boolean }>;
    try {
      // A static import crashes Expo Go, which has no AR native module.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const viro = require('@reactvision/react-viro') as typeof import('@reactvision/react-viro');
      pending = viro.isARSupportedOnDevice();
    } catch {
      pending = Promise.reject(new Error('AR native module is unavailable'));
    }
    pending
      .then((result) => {
        if (active) {
          setSupport(result.isARSupported ? 'supported' : 'unsupported');
        }
      })
      .catch(() => {
        if (active) {
          setSupport('unsupported');
        }
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  return enabled ? support : 'unsupported';
};

const measureStatusText = (state: MeasureState): string | null => {
  switch (state.status) {
    case 'idle':
      return null;
    case 'uploading':
      return 'Uploading the video…';
    case 'measuring':
      return 'Measuring the room. This can take a minute or two…';
    case 'done':
      return 'Record again to re-measure.';
    case 'error':
      return state.message;
  }
};

const ARStudioScreen = ({ onBack, onOpenCart, onOpenAIRedesign }: ARStudioScreenProps) => {
  const { catalog, roomScan, saveRoomScan } = useStudioState();
  const [mode, setMode] = useState<StudioMode>('furniture');
  const arSupport = useARSupport(mode === 'surfaces');
  const [furnitureId, setFurnitureId] = useState('');
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [surfaceId, setSurfaceId] = useState('');
  const [typedSqm, setTypedSqm] = useState('12');
  const [usingScan, setUsingScan] = useState(true);
  const [planes, setPlanes] = useState<DetectedPlane[]>([]);
  const [saveState, setSaveState] = useState<SaveScanState>({ status: 'idle' });
  const [measureState, setMeasureState] = useState<MeasureState>({ status: 'idle' });
  // Kept apart from `measureState` so the last result stays usable while a new video is measured.
  const [measurement, setMeasurement] = useState<RoomMeasurement | null>(null);
  const [measureSaveState, setMeasureSaveState] = useState<SaveScanState>({ status: 'idle' });
  const measureAbort = useRef<AbortController | null>(null);

  useEffect(() => () => measureAbort.current?.abort(), []);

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

  // Planes found in this session win, then this session's video measurement, then the last saved scan.
  const live = planes.length > 0;
  const summary = useMemo(() => summarizeScan(planes), [planes]);
  const areaSource: AreaSource | null = live
    ? 'live'
    : measurement !== null
      ? 'video'
      : roomScan !== null
        ? 'saved'
        : null;
  const floorSqm = live ? summary.areaSqm : (measurement?.floor.area_sqm ?? roomScan?.area_sqm ?? null);
  const wallSqm = live
    ? summary.wallAreaSqm
    : (measurement?.wall_area_sqm ?? roomScan?.wall_area_sqm ?? null);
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

  const onSaveMeasurement = async () => {
    if (measurement === null) {
      return;
    }
    const roomName = `Room measured ${new Date().toLocaleDateString()}`;
    setMeasureSaveState({ status: 'saving' });
    try {
      await saveRoomScan(buildMeasuredRoomScan(roomName, measurement));
      setMeasureSaveState({ status: 'saved', roomName });
    } catch (error) {
      setMeasureSaveState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not save the room measurement.',
      });
    }
  };

  const onPriceMaterials = () => {
    setUsingScan(true);
    setMode('surfaces');
  };

  const onRoomVideo = async (videoUri: string) => {
    measureAbort.current?.abort();
    const controller = new AbortController();
    measureAbort.current = controller;
    try {
      const result = await measureRoomVideo(videoUri, {
        onStage: (stage) => setMeasureState({ status: stage }),
        signal: controller.signal,
      });
      setMeasurement(result);
      setMeasureSaveState({ status: 'idle' });
      setUsingScan(true);
      setMeasureState({ status: 'done' });
    } catch (error) {
      if (!controller.signal.aborted) {
        setMeasureState({
          status: 'error',
          message: error instanceof Error ? error.message : 'The room could not be measured.',
        });
      }
    }
  };

  const scanning = mode === 'surfaces' && arSupport === 'supported';
  const measuring = measureState.status === 'uploading' || measureState.status === 'measuring';
  const NativeRoomScan = scanning
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('../components/ar/RoomScanView') as typeof import('../components/ar/RoomScanView')).default
    : null;

  return (
    <View style={styles.container}>
      {mode === 'measure' ? (
        <RoomMeasureRecorder
          busy={measuring}
          status={measureStatusText(measureState)}
          bottomInset={TOOLBAR_CLEARANCE}
          onRecorded={(uri) => {
            void onRoomVideo(uri);
          }}
        />
      ) : NativeRoomScan !== null ? (
        <NativeRoomScan activeKind={surfaceKind} material={material} onPlanesChange={onPlanesChange} />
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
        {mode === 'measure' && measurement !== null ? (
          <RoomMeasurePanel
            result={measurement}
            remeasuring={measuring}
            saveState={measureSaveState}
            onSave={() => {
              void onSaveMeasurement();
            }}
            onPriceMaterials={onPriceMaterials}
          />
        ) : null}
        {mode === 'surfaces' ? (
          <RoomScanPanel
            support={arSupport}
            floorSqm={floorSqm}
            wallSqm={wallSqm}
            source={areaSource}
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
        ) : mode === 'surfaces' ? (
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
        ) : null}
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
