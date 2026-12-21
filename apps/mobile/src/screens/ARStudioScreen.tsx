import type { RoomMeasurement } from '@ar-interior/shared-types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  NativeModules,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  TurboModuleRegistry,
  View,
} from 'react-native';
import { floorPatternAlbedoUri } from '../ar/floorPatternTexture';
import {
  buildMeasuredRoomScan,
  buildRoomScan,
  focusPlane,
  focusSizeFromMeasurement,
  summarizeScan,
  type DetectedPlane,
  type SurfaceKind,
  type SurfaceSize,
} from '../ar/roomScan';
import CameraModePicker, { type CameraLaunchMode } from '../components/ar/CameraModePicker';
import CameraViewport from '../components/ar/CameraViewport';
import FurnitureControls from '../components/ar/FurnitureControls';
import FurnitureModelView from '../components/ar/FurnitureModelView';
import RoomMeasureRecorder from '../components/ar/RoomMeasureRecorder';
import RoomScanPanel, { type AreaSource, type SaveScanState } from '../components/ar/RoomScanPanel';
import type { SurfaceMaterial } from '../components/ar/RoomScanView';
import StudioToolbar, { type StudioMode } from '../components/ar/StudioToolbar';
import SurfaceCalculator from '../components/ar/SurfaceCalculator';
import SurfaceKindPicker from '../components/ar/SurfaceKindPicker';
import SurfaceProductPicker from '../components/ar/SurfaceProductPicker';
import WallFinishPicker from '../components/ar/WallFinishPicker';
import FloorPreview from '../components/ar/FloorPreview';
import WallpaperPreview from '../components/ar/WallpaperPreview';
import LanguageSwitch from '../components/LanguageSwitch';
import {
  isFloorPattern,
  isWallpaperPattern,
  surfaceProductsFor,
  type SurfaceProduct,
  type WallFinish,
} from '../data/surfaceProducts';
import { useI18n } from '../i18n/I18nProvider';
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

/** Launch pop-ups come first; the camera only mounts once the flow reaches `active`. */
type StudioStep = 'pickMode' | 'pickKind' | 'pickFinish' | 'pickProduct' | 'active';

// Keeps the recorder's button clear of the dock until the dock has been measured.
const TOOLBAR_CLEARANCE = 96;
// The dock's own `bottom` offset plus a gap above it.
const DOCK_GAP = 28;
// Room left for the restore arrows once the studio chrome slides away.
const ARROW_CLEARANCE = 56;
const CHROME_SLIDE_MS = 220;
// Gap kept under each open panel so the hide arrows sit clear of the photo controls.
const CHROME_ARROW_GAP = 44;

type ARSupport = 'checking' | 'supported' | 'unsupported';

// The wall scanner is a native module Expo Go does not include. Load it only
// for Surfaces mode; without it, Surfaces falls back to measuring from video.
const useARSupport = (enabled: boolean): ARSupport => {
  const [support, setSupport] = useState<ARSupport>('checking');

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    let pending: Promise<{ isARSupported: boolean }>;
    // Viro loads without throwing when its native side is missing and logs an
    // error per material instead, so check for the module before requiring it.
    const hasNativeAR =
      NativeModules.VRTMaterialManager != null ||
      (TurboModuleRegistry != null && TurboModuleRegistry.get('VRTMaterialManager') != null);
    try {
      if (!hasNativeAR) {
        throw new Error('AR native module is unavailable');
      }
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

const ARStudioScreen = ({ onBack, onOpenCart, onOpenAIRedesign }: ARStudioScreenProps) => {
  const { catalog, roomScan, saveRoomScan } = useStudioState();
  const { t, te, formatDate, productTitle } = useI18n();
  const [step, setStep] = useState<StudioStep>('pickMode');
  const [mode, setMode] = useState<StudioMode>('furniture');
  const active = step === 'active';
  const arSupport = useARSupport(active && mode === 'surfaces');
  const [furnitureId, setFurnitureId] = useState('');
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [surfaceKind, setSurfaceKind] = useState<SurfaceKind | null>(null);
  const [wallFinish, setWallFinish] = useState<WallFinish | null>(null);
  const [surfaceId, setSurfaceId] = useState('');
  const [typedSqm, setTypedSqm] = useState('12');
  const [usingScan, setUsingScan] = useState(true);
  const [planes, setPlanes] = useState<DetectedPlane[]>([]);
  const [saveState, setSaveState] = useState<SaveScanState>({ status: 'idle' });
  const [measureState, setMeasureState] = useState<MeasureState>({ status: 'idle' });
  // Kept apart from `measureState` so the last result stays usable while a new video is measured.
  const [measurement, setMeasurement] = useState<RoomMeasurement | null>(null);
  const [dockHeight, setDockHeight] = useState(0);
  const [topHeight, setTopHeight] = useState(0);
  // Without plane detection, walls / floors open on the outline preview; recording a video to measure is the other view.
  const [surfaceView, setSurfaceView] = useState<'preview' | 'measure'>('preview');
  const [frozen, setFrozen] = useState(false);
  const [topChromeOpen, setTopChromeOpen] = useState(true);
  const [bottomChromeOpen, setBottomChromeOpen] = useState(true);
  const [topSlide] = useState(() => new Animated.Value(0));
  const [bottomSlide] = useState(() => new Animated.Value(0));
  const measureAbort = useRef<AbortController | null>(null);

  useEffect(() => () => measureAbort.current?.abort(), []);

  const furniture = useMemo(
    () => catalog.listings.filter((item) => item.product.unit_type === 'piece'),
    [catalog],
  );
  const surfaces = useMemo(
    () => (surfaceKind === null ? [] : surfaceProductsFor(surfaceKind)),
    [surfaceKind],
  );
  const pickerProducts = useMemo(
    () => (surfaceKind === null ? [] : surfaceProductsFor(surfaceKind, surfaceKind === 'wall' ? wallFinish : null)),
    [surfaceKind, wallFinish],
  );

  // Falls back to the first item so a selection exists as soon as the catalog arrives.
  const placed = furniture.find((item) => item.product.id === furnitureId) ?? furniture[0];
  const surface = surfaces.find((item) => item.product.id === surfaceId) ?? surfaces[0];
  const placedModel = placed === undefined ? null : bundledModelFor(placed.product);

  // Cache of the last written 1 m pattern PNG; ignored when product id no longer matches.
  const [floorAlbedo, setFloorAlbedo] = useState<{ id: string; uri: string } | null>(null);
  useEffect(() => {
    if (
      arSupport !== 'supported' ||
      surface === undefined ||
      surface.kind !== 'floor' ||
      !isFloorPattern(surface.pattern)
    ) {
      return;
    }
    const id = surface.product.id;
    let active = true;
    void floorPatternAlbedoUri(id, surface.swatch, surface.pattern)
      .then((uri) => {
        if (active) {
          setFloorAlbedo({ id, uri });
        }
      })
      .catch(() => {
        // RoomScanView keeps the swatch colour when no albedo URI is set.
      });
    return () => {
      active = false;
    };
  }, [arSupport, surface]);

  const floorAlbedoUrl =
    arSupport === 'supported' &&
    surface !== undefined &&
    surface.kind === 'floor' &&
    isFloorPattern(surface.pattern) &&
    floorAlbedo?.id === surface.product.id
      ? floorAlbedo.uri
      : null;

  const material = useMemo<SurfaceMaterial | null>(
    () =>
      surface === undefined
        ? null
        : {
            key: surface.product.id,
            albedoUrl: floorAlbedoUrl ?? surface.product.texture_albedo_url,
            normalUrl: surface.product.texture_normal_url,
            roughnessUrl: surface.product.texture_roughness_url,
            color: surface.swatch,
          },
    [surface, floorAlbedoUrl],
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
  const focus = useMemo<SurfaceSize | null>(() => {
    if (surfaceKind === null) {
      return null;
    }
    if (live) {
      const plane = focusPlane(planes, surfaceKind);
      return plane === null ? null : { width: plane.width, height: plane.height, areaSqm: plane.areaSqm };
    }
    return measurement === null ? null : focusSizeFromMeasurement(measurement, surfaceKind);
  }, [live, planes, measurement, surfaceKind]);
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
    const roomName = t('studio.roomScanName', { date: formatDate(new Date()) });
    setSaveState({ status: 'saving' });
    try {
      await saveRoomScan(buildRoomScan(roomName, planes, Platform.OS === 'ios' ? 'arkit' : 'arcore'));
      setSaveState({ status: 'saved', roomName });
    } catch (error) {
      setSaveState({
        status: 'error',
        message: error instanceof Error ? error.message : t('studio.saveScanFailed'),
      });
    }
  };

  const onSaveMeasurement = async () => {
    if (measurement === null) {
      return;
    }
    const roomName = t('studio.roomMeasuredName', { date: formatDate(new Date()) });
    setSaveState({ status: 'saving' });
    try {
      await saveRoomScan(buildMeasuredRoomScan(roomName, measurement));
      setSaveState({ status: 'saved', roomName });
    } catch (error) {
      setSaveState({
        status: 'error',
        message: error instanceof Error ? error.message : t('studio.saveMeasureFailed'),
      });
    }
  };

  const onSave = () => {
    void (live ? onSaveScan() : onSaveMeasurement());
  };

  const onPickMode = (next: CameraLaunchMode) => {
    if (next === 'aiDesign') {
      onOpenAIRedesign();
      return;
    }
    setMode(next);
    setStep(next === 'surfaces' ? 'pickKind' : 'active');
  };

  const onPickKind = (kind: SurfaceKind) => {
    if (kind !== surfaceKind) {
      setSurfaceKind(kind);
      setSurfaceId('');
      setWallFinish(null);
      setSurfaceView('preview');
    }
    setStep(kind === 'wall' ? 'pickFinish' : 'pickProduct');
  };

  const onPickFinish = (finish: WallFinish) => {
    setWallFinish(finish);
    setStep('pickProduct');
  };

  const onPickProduct = (product: SurfaceProduct) => {
    setSurfaceId(product.product.id);
    setUsingScan(true);
    setMode('surfaces');
    setStep('active');
  };

  const onToolbarMode = (next: StudioMode) => {
    if (next === 'surfaces') {
      setStep('pickKind');
      return;
    }
    setMode(next);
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
      setSaveState({ status: 'idle' });
      setUsingScan(true);
      setMeasureState({ status: 'done' });
    } catch (error) {
      if (!controller.signal.aborted) {
        setMeasureState({
          status: 'error',
          message: error instanceof Error ? error.message : t('studio.measureFailed'),
        });
      }
    }
  };

  const onFrozenChange = useCallback((next: boolean) => {
    setFrozen(next);
    setTopChromeOpen(!next);
    setBottomChromeOpen(!next);
  }, []);

  useEffect(() => {
    Animated.timing(topSlide, {
      toValue: topChromeOpen ? 0 : 1,
      duration: CHROME_SLIDE_MS,
      useNativeDriver: true,
    }).start();
  }, [topChromeOpen, topSlide]);

  useEffect(() => {
    Animated.timing(bottomSlide, {
      toValue: bottomChromeOpen ? 0 : 1,
      duration: CHROME_SLIDE_MS,
      useNativeDriver: true,
    }).start();
  }, [bottomChromeOpen, bottomSlide]);

  const scanning = active && mode === 'surfaces' && arSupport === 'supported';
  const measuring = measureState.status === 'uploading' || measureState.status === 'measuring';
  const NativeRoomScan = scanning
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('../components/ar/RoomScanView') as typeof import('../components/ar/RoomScanView')).default
    : null;
  const canPreviewWall =
    active &&
    mode === 'surfaces' &&
    surfaceKind === 'wall' &&
    arSupport === 'unsupported' &&
    surface !== undefined &&
    isWallpaperPattern(surface.pattern);
  const canPreviewFloor =
    active &&
    mode === 'surfaces' &&
    surfaceKind === 'floor' &&
    arSupport === 'unsupported' &&
    surface !== undefined &&
    isFloorPattern(surface.pattern);
  const previewingWall = canPreviewWall && surfaceView === 'preview';
  const previewingFloor = canPreviewFloor && surfaceView === 'preview';
  const previewingSurface = previewingWall || previewingFloor;
  const openBottomInset = dockHeight > 0 ? dockHeight + DOCK_GAP : TOOLBAR_CLEARANCE;
  const bottomInset = !bottomChromeOpen
    ? ARROW_CLEARANCE
    : openBottomInset + (frozen ? CHROME_ARROW_GAP : 0);
  const previewTopInset = topChromeOpen ? topHeight : ARROW_CLEARANCE;
  const topHideDistance = Math.max(topHeight, 120) + 24;
  const bottomHideDistance = Math.max(dockHeight, 120) + 24;
  const measureStatus =
    measureState.status === 'idle'
      ? null
      : measureState.status === 'uploading'
        ? t('studio.uploading')
        : measureState.status === 'measuring'
          ? t('studio.measuring')
          : measureState.status === 'done'
            ? t('studio.remeasure')
            : measureState.status === 'error'
              ? te(measureState.message)
              : null;

  return (
    <View style={styles.container}>
      <CameraModePicker visible={step === 'pickMode'} onSelect={onPickMode} onBack={onBack} />
      <SurfaceKindPicker
        visible={step === 'pickKind'}
        onSelect={onPickKind}
        onBack={() => setStep('pickMode')}
      />
      <WallFinishPicker
        visible={step === 'pickFinish'}
        onSelect={onPickFinish}
        onBack={() => setStep('pickKind')}
      />
      <SurfaceProductPicker
        visible={step === 'pickProduct'}
        kind={surfaceKind}
        finish={surfaceKind === 'wall' ? wallFinish : null}
        products={pickerProducts}
        selectedId={surface?.product.id ?? null}
        onSelect={onPickProduct}
        onBack={() => setStep(surfaceKind === 'wall' ? 'pickFinish' : 'pickKind')}
      />

      {!active ? null : NativeRoomScan !== null ? (
        <NativeRoomScan activeKind={surfaceKind} material={material} onPlanesChange={onPlanesChange} />
      ) : mode === 'surfaces' && arSupport === 'checking' ? null : previewingWall &&
        surface !== undefined &&
        isWallpaperPattern(surface.pattern) ? (
        <WallpaperPreview
          swatch={surface.swatch}
          pattern={surface.pattern}
          wallSizeM={focus}
          topInset={previewTopInset}
          bottomInset={bottomInset}
          controlsVisible={!frozen || bottomChromeOpen}
          onFrozenChange={onFrozenChange}
        />
      ) : previewingFloor && surface !== undefined && isFloorPattern(surface.pattern) ? (
        <FloorPreview
          swatch={surface.swatch}
          pattern={surface.pattern}
          floorSizeM={focus}
          topInset={previewTopInset}
          bottomInset={bottomInset}
          controlsVisible={!frozen || bottomChromeOpen}
          onFrozenChange={onFrozenChange}
        />
      ) : mode === 'surfaces' ? (
        <RoomMeasureRecorder
          busy={measuring}
          status={measureStatus}
          bottomInset={bottomInset}
          onRecorded={(uri) => {
            void onRoomVideo(uri);
          }}
        />
      ) : (
        <CameraViewport />
      )}

      {active && mode === 'furniture' && placed !== undefined && placedModel !== null ? (
        <FurnitureModelView
          assetModule={placedModel}
          title={productTitle(placed.product.id, placed.product.title)}
          scale={scale}
          rotation={rotation}
        />
      ) : null}

      {active &&
      mode === 'surfaces' &&
      arSupport === 'unsupported' &&
      surface !== undefined &&
      !previewingSurface ? (
        <View
          pointerEvents="none"
          style={[styles.surfaceWash, { backgroundColor: surface.swatch }]}
        />
      ) : null}

      <Animated.View
        accessibilityElementsHidden={!topChromeOpen}
        importantForAccessibility={topChromeOpen ? 'yes' : 'no-hide-descendants'}
        pointerEvents={topChromeOpen ? 'auto' : 'none'}
        style={[
          styles.top,
          {
            transform: [
              {
                translateY: topSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -topHideDistance],
                }),
              },
            ],
          },
        ]}
        onLayout={(event) => setTopHeight(event.nativeEvent.layout.y + event.nativeEvent.layout.height)}
      >
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.topButton}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={t('studio.backHome')}
          >
            <Text style={styles.topButtonText}>{t('common.back')}</Text>
          </TouchableOpacity>
          <View style={styles.topActions}>
            <LanguageSwitch compact />
            <TouchableOpacity
              style={styles.topButton}
              onPress={onOpenCart}
              accessibilityRole="button"
              accessibilityLabel={t('studio.openCart')}
            >
              <Text style={styles.topButtonText}>{t('common.cart')}</Text>
            </TouchableOpacity>
            {frozen ? (
              <TouchableOpacity
                style={styles.chromeArrowInline}
                onPress={() => setTopChromeOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t('studio.hideTop')}
              >
                <Text style={styles.chromeArrowText}>▲</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
        {active && mode === 'surfaces' ? (
          <RoomScanPanel
            support={arSupport}
            kind={surfaceKind}
            focus={focus}
            totalSqm={scannedSqm}
            source={areaSource}
            measuring={measuring}
            saveState={saveState}
            onSave={onSave}
            onChangeKind={() => setStep('pickKind')}
            onChangeProduct={() => setStep(surfaceKind === 'wall' && wallFinish === null ? 'pickFinish' : 'pickProduct')}
            surfacePreview={
              canPreviewWall || canPreviewFloor
                ? {
                    active: previewingSurface,
                    onToggle: () =>
                      setSurfaceView((current) => (current === 'preview' ? 'measure' : 'preview')),
                  }
                : null
            }
          />
        ) : null}
      </Animated.View>

      {frozen && !topChromeOpen ? (
        <TouchableOpacity
          style={[styles.chromeArrow, styles.topArrow, { top: 12 }]}
          onPress={() => setTopChromeOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('studio.showTop')}
        >
          <Text style={styles.chromeArrowText}>▼</Text>
        </TouchableOpacity>
      ) : null}

      <Animated.View
        accessibilityElementsHidden={!bottomChromeOpen}
        importantForAccessibility={bottomChromeOpen ? 'yes' : 'no-hide-descendants'}
        pointerEvents={bottomChromeOpen ? 'auto' : 'none'}
        style={[
          styles.dock,
          {
            transform: [
              {
                translateY: bottomSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, bottomHideDistance],
                }),
              },
            ],
          },
        ]}
        onLayout={(event) => setDockHeight(event.nativeEvent.layout.height)}
      >
        {!active ? null : mode === 'furniture' ? (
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
            product={surface ?? null}
            measuredSqm={measuredSqm}
            surfaceKind={surfaceKind}
            scannedSqm={scannedSqm}
            usingScan={scanDrivesArea}
            onChangeMeasuredSqm={onChangeMeasuredSqm}
            onUseScan={() => setUsingScan(true)}
          />
        ) : null}
        <StudioToolbar mode={mode} onChangeMode={onToolbarMode} onOpenAIRedesign={onOpenAIRedesign} />
      </Animated.View>

      {frozen ? (
        <TouchableOpacity
          style={[
            styles.chromeArrow,
            styles.bottomArrow,
            {
              bottom: bottomChromeOpen ? (dockHeight > 0 ? dockHeight + 4 : 16) : 16,
            },
          ]}
          onPress={() => setBottomChromeOpen((current) => !current)}
          accessibilityRole="button"
          accessibilityLabel={bottomChromeOpen ? t('studio.hideBottom') : t('studio.showBottom')}
        >
          <Text style={styles.chromeArrowText}>{bottomChromeOpen ? '▼' : '▲'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.background,
    flex: 1,
    overflow: 'hidden',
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
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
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
  chromeArrow: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    position: 'absolute',
    width: 56,
    zIndex: 4,
  },
  topArrow: {
    left: '50%',
    marginLeft: -28,
  },
  chromeArrowInline: {
    alignItems: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 44,
  },
  bottomArrow: {
    left: '50%',
    marginLeft: -28,
  },
  chromeArrowText: {
    color: theme.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
  },
});

export default ARStudioScreen;
