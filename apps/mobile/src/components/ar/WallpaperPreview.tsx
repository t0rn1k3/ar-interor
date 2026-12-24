import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import {
  coverMapping,
  estimateWallSize,
  imageToView,
  isConvex,
  moveCorner,
  rectQuad,
  viewToImage,
  type CoverMapping,
  type Point,
  type Quad,
} from '../../ar/wallQuad';
import type { WallpaperPattern } from '../../data/surfaceProducts';
import { useI18n } from '../../i18n/I18nProvider';
import { segmentWall, type WallMaps } from '../../services/wallSegmentation';
import { theme } from '../../theme/theme';
import WallpaperOverlay, { createWallMapTexture, packWallMapRgba } from './WallpaperOverlay';

const HANDLE_SIZE = 44;
const CONTROLS_HEIGHT = 52;
const MARGIN = 24;
const TAP_SLOP = 12;
const MASK_SAMPLE_GRID = 20;
/** Treat the mask as empty when wall pixels cover this share of the view or less. */
const EMPTY_MASK_SHARE = 0.02;
const MASK_EMPTY_ERROR = 'wallpaper.maskEmpty';

type WallpaperPreviewProps = {
  swatch: string;
  pattern: WallpaperPattern;
  /** The measured wall, when there is one, so the print is drawn at its true size. */
  wallSizeM: { width: number; height: number } | null;
  /** Space taken by the panels above and the dock below, kept clear for the default outline. */
  topInset: number;
  bottomInset: number;
  /** Hide live freeze / adjust controls while the studio chrome is off-screen. Frozen frames keep them. */
  controlsVisible?: boolean;
  onFrozenChange?: (frozen: boolean) => void;
};

type Size = { width: number; height: number };

type ImageQuad = readonly [Point, Point, Point, Point];

/** A detected wall whose outline the user can still drag. Corners are fractions of the photo. */
type EditableWall = {
  id: number;
  corners: ImageQuad;
  areaFraction: number;
};

type CoverMode = 'all' | 'this';

type CornerHandleProps = {
  index: number;
  x: number;
  y: number;
  onGrab: () => void;
  onDrag: (index: number, dx: number, dy: number) => void;
};

const asQuad = (points: readonly Point[]): Quad => points as unknown as Quad;

const asImageQuad = (points: readonly Point[]): ImageQuad => points as unknown as ImageQuad;

const wallsFromMaps = (maps: WallMaps): EditableWall[] =>
  maps.walls.map((wall) => ({
    id: wall.id,
    corners: asImageQuad(wall.corners),
    areaFraction: wall.area_fraction,
  }));

const toViewQuad = (corners: ImageQuad, cover: CoverMapping): Quad =>
  asQuad(corners.map((corner) => imageToView(cover, corner)));

const toImageQuad = (quad: Quad, cover: CoverMapping): ImageQuad =>
  asImageQuad(quad.map((corner) => viewToImage(cover, corner)));

/** Keep a handle on screen when its corner sits outside the frozen photo's crop. */
const handlePoint = (point: Point, view: Size): Point => {
  const inset = HANDLE_SIZE / 2;
  return {
    x: Math.min(Math.max(point.x, inset), view.width - inset),
    y: Math.min(Math.max(point.y, inset), view.height - inset),
  };
};

const sampleLabel = (maps: WallMaps, cover: CoverMapping, viewPoint: Point): number => {
  const image = viewToImage(cover, viewPoint);
  const x = Math.min(Math.max(Math.floor(image.x * maps.width), 0), maps.width - 1);
  const y = Math.min(Math.max(Math.floor(image.y * maps.height), 0), maps.height - 1);
  return maps.labels[y * maps.width + x] ?? 0;
};

/** Share of a coarse view grid whose cover-mapped label is a wall id. */
const labelHitShare = (maps: WallMaps, view: Size): number => {
  const cover = coverMapping(maps, view);
  let hits = 0;
  const total = MASK_SAMPLE_GRID * MASK_SAMPLE_GRID;
  for (let row = 0; row < MASK_SAMPLE_GRID; row += 1) {
    for (let col = 0; col < MASK_SAMPLE_GRID; col += 1) {
      const viewPoint = {
        x: ((col + 0.5) / MASK_SAMPLE_GRID) * view.width,
        y: ((row + 0.5) / MASK_SAMPLE_GRID) * view.height,
      };
      if (sampleLabel(maps, cover, viewPoint) !== 0) {
        hits += 1;
      }
    }
  }
  return hits / total;
};

const maskCoversView = (maps: WallMaps, view: Size): boolean => labelHitShare(maps, view) > EMPTY_MASK_SHARE;

const labelsForCover = (maps: WallMaps, coverMode: CoverMode, selectedId: number | null): Uint8Array => {
  if (coverMode !== 'this' || selectedId === null) {
    return maps.labels;
  }
  const filtered = new Uint8Array(maps.labels.length);
  for (let index = 0; index < maps.labels.length; index += 1) {
    filtered[index] = maps.labels[index] === selectedId ? selectedId : 0;
  }
  return filtered;
};

/** Keep coverage on the selected wall and on the 1 px ramp just outside it. */
const coverageForCover = (maps: WallMaps, coverMode: CoverMode, selectedId: number | null): Uint8Array => {
  if (coverMode !== 'this' || selectedId === null) {
    return maps.coverage;
  }
  const { width, height, labels, coverage } = maps;
  const filtered = new Uint8Array(coverage.length);
  const labelAt = (x: number, y: number): number => labels[y * width + x] ?? 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const label = labels[index] ?? 0;
      if (label === selectedId) {
        filtered[index] = coverage[index] ?? 0;
        continue;
      }
      if (label !== 0) {
        continue;
      }
      let touchesSelected = false;
      for (let dy = -1; dy <= 1 && !touchesSelected; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            continue;
          }
          if (labelAt(nx, ny) === selectedId) {
            touchesSelected = true;
            break;
          }
        }
      }
      if (touchesSelected) {
        filtered[index] = coverage[index] ?? 0;
      }
    }
  }
  return filtered;
};

const outlinesForOverlay = (walls: readonly EditableWall[], cover: CoverMapping): Quad[] => {
  const maxId = walls.reduce((highest, wall) => Math.max(highest, wall.id), 0);
  const outlines: Quad[] = [];
  for (let id = 1; id <= maxId; id += 1) {
    const wall = walls.find((candidate) => candidate.id === id);
    outlines.push(wall === undefined ? rectQuad(0, 0, 0, 0) : toViewQuad(wall.corners, cover));
  }
  return outlines;
};

const largestWallId = (walls: readonly EditableWall[]): number | null => {
  let best: EditableWall | null = null;
  for (const wall of walls) {
    if (best === null || wall.areaFraction > best.areaFraction) {
      best = wall;
    }
  }
  return best?.id ?? null;
};

const CornerHandle = ({ index, x, y, onGrab, onDrag }: CornerHandleProps) => {
  const { t } = useI18n();
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: onGrab,
        onPanResponderMove: (_event, gesture) => onDrag(index, gesture.dx, gesture.dy),
      }),
    [index, onGrab, onDrag],
  );

  return (
    <View
      {...responder.panHandlers}
      style={[styles.handle, { left: x - HANDLE_SIZE / 2, top: y - HANDLE_SIZE / 2 }]}
      accessibilityRole="adjustable"
      accessibilityLabel={t('wallpaper.corner', { n: index + 1 })}
    >
      <View style={styles.handleDot} />
    </View>
  );
};

const WallpaperPreview = ({
  swatch,
  pattern,
  wallSizeM,
  topInset,
  bottomInset,
  controlsVisible = true,
  onFrozenChange,
}: WallpaperPreviewProps) => {
  const { t, te } = useI18n();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [ready, setReady] = useState(false);
  const [frozenUri, setFrozenUri] = useState<string | null>(null);
  const [freezing, setFreezing] = useState(false);
  const [finding, setFinding] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);
  const [maps, setMaps] = useState<WallMaps | null>(null);
  const [walls, setWalls] = useState<EditableWall[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [coverMode, setCoverMode] = useState<CoverMode>('all');
  const [editing, setEditing] = useState(true);
  const [view, setView] = useState<Size | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const quadRef = useRef<Quad | null>(null);
  const wallsRef = useRef<EditableWall[]>([]);
  const selectedIdRef = useRef<number | null>(null);
  const mapsRef = useRef<WallMaps | null>(null);
  const viewRef = useRef<Size | null>(null);
  const dragStart = useRef<Quad | null>(null);
  const tapStart = useRef<Point | null>(null);
  const originalWalls = useRef<EditableWall[]>([]);
  const showCamera = focused && permission?.granted === true && frozenUri === null;
  const emptyMask = maps !== null && view !== null && !maskCoversView(maps, view);
  const masked = maps !== null && walls.length > 0 && !emptyMask;
  const frozen = frozenUri !== null;
  const showPreviewControls = controlsVisible || frozen;

  useEffect(() => {
    onFrozenChange?.(frozen);
  }, [frozen, onFrozenChange]);

  useEffect(
    () => () => {
      onFrozenChange?.(false);
    },
    [onFrozenChange],
  );

  useEffect(() => {
    quadRef.current = quad;
  }, [quad]);

  useEffect(() => {
    wallsRef.current = walls;
  }, [walls]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    mapsRef.current = maps;
  }, [maps]);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const defaultQuad = useCallback(
    (size: Size): Quad => {
      const top = Math.min(topInset + MARGIN, size.height / 2 - MARGIN);
      const bottom = Math.max(size.height - bottomInset - CONTROLS_HEIGHT - MARGIN, size.height / 2 + MARGIN);
      return rectQuad(MARGIN, top, size.width - MARGIN, bottom);
    },
    [topInset, bottomInset],
  );

  const cover = useMemo(
    () => (maps === null || view === null ? null : coverMapping(maps, view)),
    [maps, view],
  );

  const selectedWall = walls.find((wall) => wall.id === selectedId) ?? null;
  const selectedQuad = selectedWall !== null && cover !== null ? toViewQuad(selectedWall.corners, cover) : null;
  const overlayQuad = selectedQuad ?? quad;
  const overlayOutlines = useMemo(
    () => (cover === null ? undefined : outlinesForOverlay(walls, cover)),
    [cover, walls],
  );

  const cancelDetection = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setFinding(false);
  }, []);

  const clearDetection = useCallback(() => {
    cancelDetection();
    setFindError(null);
    setMaps(null);
    setWalls([]);
    originalWalls.current = [];
    setSelectedId(null);
    setCoverMode('all');
  }, [cancelDetection]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!focused) {
      abortRef.current?.abort();
    }
  }, [focused]);

  const textures = useMemo(() => {
    if (maps === null) {
      return null;
    }
    return {
      labels: createWallMapTexture(
        packWallMapRgba(labelsForCover(maps, coverMode, selectedId)),
        maps.width,
        maps.height,
        true,
      ),
      shading: createWallMapTexture(packWallMapRgba(maps.shading), maps.width, maps.height),
      coverage: createWallMapTexture(
        packWallMapRgba(coverageForCover(maps, coverMode, selectedId)),
        maps.width,
        maps.height,
      ),
    };
  }, [maps, coverMode, selectedId]);

  useEffect(
    () => () => {
      textures?.labels.dispose();
      textures?.shading.dispose();
      textures?.coverage.dispose();
    },
    [textures],
  );

  const rejectEmptyMask = useCallback(() => {
    setMaps(null);
    setWalls([]);
    originalWalls.current = [];
    setSelectedId(null);
    setCoverMode('all');
    setEditing(true);
    setFindError(MASK_EMPTY_ERROR);
  }, []);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    const nextView = { width, height };
    setView(nextView);
    setQuad((current) => current ?? defaultQuad(nextView));
    if (maps !== null && !maskCoversView(maps, nextView)) {
      rejectEmptyMask();
    }
  };

  const onGrab = useCallback(() => {
    const currentMaps = mapsRef.current;
    const currentView = viewRef.current;
    const currentSelected = selectedIdRef.current;
    if (currentMaps !== null && currentView !== null && currentSelected !== null) {
      const wall = wallsRef.current.find((candidate) => candidate.id === currentSelected);
      dragStart.current = wall === undefined ? null : toViewQuad(wall.corners, coverMapping(currentMaps, currentView));
      return;
    }
    dragStart.current = quadRef.current;
  }, []);

  const onDrag = useCallback((index: number, dx: number, dy: number) => {
    const start = dragStart.current;
    const currentView = viewRef.current;
    if (start === null || currentView === null) {
      return;
    }
    const corner = start[index];
    const currentMaps = mapsRef.current;
    const selected = selectedIdRef.current;
    const slack = currentMaps === null ? 0 : HANDLE_SIZE;
    const nextPoint = {
      x: Math.min(Math.max(corner.x + dx, -slack), currentView.width + slack),
      y: Math.min(Math.max(corner.y + dy, -slack), currentView.height + slack),
    };
    const next = moveCorner(start, index, nextPoint);
    if (!isConvex(next)) {
      return;
    }
    if (currentMaps !== null && selected !== null) {
      const nextCover = coverMapping(currentMaps, currentView);
      setWalls((current) =>
        current.map((wall) => (wall.id === selected ? { ...wall, corners: toImageQuad(next, nextCover) } : wall)),
      );
      return;
    }
    setQuad(next);
  }, []);

  const applyDetection = (found: WallMaps) => {
    const currentView = viewRef.current ?? view;
    if (currentView !== null && !maskCoversView(found, currentView)) {
      rejectEmptyMask();
      return;
    }
    const nextWalls = wallsFromMaps(found);
    originalWalls.current = nextWalls.map((wall) => ({ ...wall, corners: asImageQuad(wall.corners) }));
    setMaps(found);
    setWalls(nextWalls);
    setSelectedId(null);
    setCoverMode('all');
    setEditing(false);
    setFindError(null);
  };

  const detectWalls = async (photoUri: string) => {
    cancelDetection();
    const controller = new AbortController();
    abortRef.current = controller;
    setFinding(true);
    setFindError(null);
    setMaps(null);
    setWalls([]);
    setSelectedId(null);
    setCoverMode('all');
    try {
      const found = await segmentWall(photoUri, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      applyDetection(found);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      setFindError(error instanceof Error ? error.message : t('wallpaper.findFailed'));
      setEditing(true);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setFinding(false);
      }
    }
  };

  const onFreeze = async () => {
    if (frozenUri !== null) {
      clearDetection();
      setFrozenUri(null);
      setReady(false);
      setEditing(true);
      return;
    }
    const camera = cameraRef.current;
    if (camera === null) {
      return;
    }
    setFreezing(true);
    try {
      const photo = await camera.takePictureAsync({ quality: 0.92, shutterSound: false });
      setFrozenUri(photo.uri);
      void detectWalls(photo.uri);
    } catch (error) {
      console.warn('Could not freeze the camera frame', error);
    } finally {
      setFreezing(false);
    }
  };

  const onTapWall = (event: GestureResponderEvent) => {
    const currentMaps = mapsRef.current;
    const currentView = viewRef.current;
    const start = tapStart.current;
    tapStart.current = null;
    if (currentMaps === null || currentView === null || start === null) {
      return;
    }
    const { locationX, locationY } = event.nativeEvent;
    if (Math.hypot(locationX - start.x, locationY - start.y) > TAP_SLOP) {
      return;
    }
    const hit = sampleLabel(currentMaps, coverMapping(currentMaps, currentView), { x: locationX, y: locationY });
    if (hit === 0) {
      setSelectedId(null);
      setEditing(false);
      return;
    }
    setSelectedId(hit);
    setEditing(true);
  };

  const selectThisWall = () => {
    const id = selectedId ?? largestWallId(walls);
    if (id === null) {
      return;
    }
    setSelectedId(id);
    setCoverMode('this');
    setEditing(true);
  };

  const resetOutline = () => {
    if (view === null) {
      return;
    }
    if (masked) {
      setWalls(originalWalls.current.map((wall) => ({ ...wall, corners: asImageQuad(wall.corners) })));
      return;
    }
    setQuad(defaultQuad(view));
  };

  const wallSize = useMemo(
    () => (overlayQuad === null ? null : estimateWallSize(overlayQuad, wallSizeM)),
    [overlayQuad, wallSizeM],
  );

  const outlineEditing = editing || emptyMask;
  const handleQuad = masked ? (editing ? selectedQuad : null) : outlineEditing ? quad : null;
  const showHandles = handleQuad !== null && view !== null && !finding;
  const maskError = emptyMask ? MASK_EMPTY_ERROR : findError;

  let status: string | null = null;
  if (finding) {
    status = t('wallpaper.finding');
  } else if (maskError !== null) {
    status = t('wallpaper.dragCorners', {
      error: maskError === MASK_EMPTY_ERROR ? t(MASK_EMPTY_ERROR) : te(maskError),
    });
  } else if (masked) {
    status = walls.length === 1 ? t('wallpaper.wallFound') : t('wallpaper.wallsFound');
  }

  if (permission?.granted !== true) {
    return (
      <View style={styles.viewport}>
        <View style={styles.permission}>
          <Text style={styles.permissionText}>
            {permission === null ? t('common.openingCamera') : t('wallpaper.needsCamera')}
          </Text>
          {permission !== null && permission.granted === false ? (
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={() => {
                void requestPermission();
              }}
              accessibilityRole="button"
              accessibilityLabel={t('common.enableCamera')}
            >
              <Text style={styles.permissionButtonText}>{t('common.enableCamera')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.viewport} onLayout={onLayout}>
      {showCamera ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          onCameraReady={() => setReady(true)}
        />
      ) : null}
      {frozenUri !== null ? (
        <Image source={{ uri: frozenUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : null}

      {view !== null && overlayQuad !== null && wallSize !== null ? (
        <WallpaperOverlay
          quad={overlayQuad}
          view={view}
          wallSizeM={wallSize}
          swatch={swatch}
          pattern={pattern}
          showOutline={outlineEditing && (!masked || selectedQuad !== null)}
          labels={masked ? textures?.labels ?? null : null}
          coverage={masked ? textures?.coverage ?? null : null}
          shading={masked ? textures?.shading ?? null : null}
          outlines={masked ? overlayOutlines : undefined}
        />
      ) : null}

      {masked && !finding ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPressIn={(event) => {
            tapStart.current = { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY };
          }}
          onPress={onTapWall}
          accessibilityRole="button"
          accessibilityLabel={t('wallpaper.selectWall')}
        />
      ) : null}

      {showHandles && handleQuad !== null && view !== null
        ? handleQuad.map((corner, index) => {
            const shown = handlePoint(corner, view);
            return (
              <CornerHandle
                key={index}
                index={index}
                x={shown.x}
                y={shown.y}
                onGrab={onGrab}
                onDrag={onDrag}
              />
            );
          })
        : null}

      {finding ? (
        <View style={styles.finding} pointerEvents="none">
          <ActivityIndicator color="#F8F7F4" />
          <Text style={styles.findingText}>{t('wallpaper.finding')}</Text>
        </View>
      ) : null}

      {status !== null ? (
        <View style={[styles.statusWrap, { bottom: bottomInset + CONTROLS_HEIGHT }]} pointerEvents="none">
          <Text style={styles.status}>{status}</Text>
        </View>
      ) : null}

      {showPreviewControls ? (
        <View style={[styles.controls, { bottom: bottomInset }]}>
          <ControlButton
            label={frozenUri !== null ? t('wallpaper.live') : freezing ? t('wallpaper.freezing') : t('wallpaper.freeze')}
            accessibilityLabel={frozenUri !== null ? t('wallpaper.liveA11y') : t('wallpaper.freezeA11y')}
            disabled={freezing || (frozenUri === null && !ready)}
            onPress={() => {
              void onFreeze();
            }}
          />
          {masked ? (
            <ControlButton
              label={coverMode === 'all' ? t('wallpaper.allWalls') : t('wallpaper.thisWall')}
              accessibilityLabel={coverMode === 'all' ? t('wallpaper.coverThis') : t('wallpaper.coverAll')}
              disabled={finding}
              onPress={() => {
                if (coverMode === 'all') {
                  selectThisWall();
                } else {
                  setCoverMode('all');
                }
              }}
            />
          ) : maskError !== null ? (
            <ControlButton
              label={t('wallpaper.fill')}
              accessibilityLabel={t('wallpaper.fillA11y')}
              disabled={finding}
              onPress={() => view !== null && setQuad(rectQuad(0, 0, view.width, view.height))}
            />
          ) : null}
          <ControlButton
            label={t('wallpaper.reset')}
            accessibilityLabel={t('wallpaper.resetA11y')}
            disabled={finding}
            onPress={resetOutline}
          />
          <ControlButton
            label={outlineEditing ? t('wallpaper.done') : t('wallpaper.adjust')}
            accessibilityLabel={outlineEditing ? t('wallpaper.hideHandles') : t('wallpaper.showHandles')}
            primary
            disabled={finding}
            onPress={() => {
              if (!outlineEditing && masked && selectedId === null) {
                const id = largestWallId(walls);
                setSelectedId(id);
              }
              setEditing((current) => !current);
            }}
          />
        </View>
      ) : null}
    </View>
  );
};

type ControlButtonProps = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
};

const ControlButton = ({ label, accessibilityLabel, onPress, disabled = false, primary = false }: ControlButtonProps) => (
  <TouchableOpacity
    style={[styles.control, primary && styles.controlPrimary, disabled && styles.controlDisabled]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    accessibilityState={{ disabled }}
  >
    <Text style={[styles.controlText, primary && styles.controlTextPrimary]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  viewport: {
    backgroundColor: '#2A2A28',
    flex: 1,
  },
  handle: {
    alignItems: 'center',
    height: HANDLE_SIZE,
    justifyContent: 'center',
    position: 'absolute',
    width: HANDLE_SIZE,
  },
  handleDot: {
    backgroundColor: theme.primary,
    borderColor: '#FFFFFF',
    borderRadius: 11,
    borderWidth: 3,
    height: 22,
    width: 22,
  },
  finding: {
    alignItems: 'center',
    backgroundColor: 'rgba(42, 42, 40, 0.45)',
    bottom: 0,
    gap: 10,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  findingText: {
    color: '#F8F7F4',
    fontSize: 16,
    fontWeight: '700',
  },
  statusWrap: {
    left: 16,
    position: 'absolute',
    right: 16,
  },
  status: {
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderRadius: 12,
    color: theme.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 8,
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    gap: 8,
    height: CONTROLS_HEIGHT - 12,
    left: 16,
    position: 'absolute',
    right: 16,
  },
  control: {
    alignItems: 'center',
    backgroundColor: 'rgba(248, 247, 244, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
  },
  controlPrimary: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  controlDisabled: {
    opacity: 0.5,
  },
  controlText: {
    color: theme.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  controlTextPrimary: {
    color: theme.surface,
  },
  permission: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: 32,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  permissionText: {
    color: '#F8F7F4',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  permissionButton: {
    backgroundColor: theme.primary,
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  permissionButtonText: {
    color: theme.surface,
    fontWeight: '700',
  },
});

export default WallpaperPreview;
