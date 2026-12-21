import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  estimateFloorSize,
  isConvex,
  moveCorner,
  type Point,
  type Quad,
} from '../../ar/wallQuad';
import type { FloorPattern } from '../../data/surfaceProducts';
import { useI18n } from '../../i18n/I18nProvider';
import { theme } from '../../theme/theme';
import FloorOverlay from './FloorOverlay';

const HANDLE_SIZE = 44;
const CONTROLS_HEIGHT = 52;
const MARGIN = 24;

type FloorPreviewProps = {
  swatch: string;
  pattern: FloorPattern;
  /** The measured floor, when there is one, so boards are drawn at their true size. */
  floorSizeM: { width: number; height: number } | null;
  /** Space taken by the panels above and the dock below, kept clear for the default outline. */
  topInset: number;
  bottomInset: number;
  /** Hide freeze / adjust controls while the studio chrome is off-screen. */
  controlsVisible?: boolean;
  onFrozenChange?: (frozen: boolean) => void;
};

type Size = { width: number; height: number };

type CornerHandleProps = {
  index: number;
  x: number;
  y: number;
  onGrab: () => void;
  onDrag: (index: number, dx: number, dy: number) => void;
};

/**
 * Trapezoid in the lower half of the view: wide at the near (bottom) edge, narrow at the far edge,
 * so the starting outline reads like a floor plane before the user lines it up.
 */
const floorTrapezoid = (size: Size, topInset: number, bottomInset: number): Quad => {
  const top = Math.min(Math.max(topInset + MARGIN * 2, size.height * 0.42), size.height * 0.55);
  const bottom = Math.max(
    size.height - bottomInset - CONTROLS_HEIGHT - MARGIN,
    size.height * 0.55 + MARGIN,
  );
  const nearLeft = MARGIN;
  const nearRight = size.width - MARGIN;
  const farInset = Math.min(size.width * 0.18, (nearRight - nearLeft) * 0.22);
  return [
    { x: nearLeft + farInset, y: top },
    { x: nearRight - farInset, y: top },
    { x: nearRight, y: bottom },
    { x: nearLeft, y: bottom },
  ];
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
      accessibilityLabel={t('floor.corner', { n: index + 1 })}
    >
      <View style={styles.handleDot} />
    </View>
  );
};

const FloorPreview = ({
  swatch,
  pattern,
  floorSizeM,
  topInset,
  bottomInset,
  controlsVisible = true,
  onFrozenChange,
}: FloorPreviewProps) => {
  const { t } = useI18n();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [frozenUri, setFrozenUri] = useState<string | null>(null);
  const [freezing, setFreezing] = useState(false);
  const [editing, setEditing] = useState(true);
  const [view, setView] = useState<Size | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const quadRef = useRef<Quad | null>(null);
  const viewRef = useRef<Size | null>(null);
  const dragStart = useRef<Quad | null>(null);
  const showCamera = focused && permission?.granted === true && frozenUri === null;
  const frozen = frozenUri !== null;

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
    viewRef.current = view;
  }, [view]);

  const defaultQuad = useCallback(
    (size: Size): Quad => floorTrapezoid(size, topInset, bottomInset),
    [topInset, bottomInset],
  );

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setView({ width, height });
    setQuad((current) => current ?? defaultQuad({ width, height }));
  };

  const onGrab = useCallback(() => {
    dragStart.current = quadRef.current;
  }, []);

  const onDrag = useCallback((index: number, dx: number, dy: number) => {
    const start = dragStart.current;
    const currentView = viewRef.current;
    if (start === null || currentView === null) {
      return;
    }
    const corner = start[index];
    const nextPoint: Point = {
      x: Math.min(Math.max(corner.x + dx, 0), currentView.width),
      y: Math.min(Math.max(corner.y + dy, 0), currentView.height),
    };
    const next = moveCorner(start, index, nextPoint);
    if (!isConvex(next)) {
      return;
    }
    setQuad(next);
  }, []);

  const onFreeze = async () => {
    if (frozenUri !== null) {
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
      const photo = await camera.takePictureAsync({ quality: 0.7, shutterSound: false });
      setFrozenUri(photo.uri);
    } catch (error) {
      console.warn('Could not freeze the camera frame', error);
    } finally {
      setFreezing(false);
    }
  };

  const resetOutline = () => {
    if (view === null) {
      return;
    }
    setQuad(defaultQuad(view));
  };

  const floorSize = useMemo(
    () => (quad === null ? null : estimateFloorSize(quad, floorSizeM)),
    [quad, floorSizeM],
  );

  const showHandles = editing && quad !== null && view !== null;

  if (permission?.granted !== true) {
    return (
      <View style={styles.viewport}>
        <View style={styles.permission}>
          <Text style={styles.permissionText}>
            {permission === null ? t('common.openingCamera') : t('floor.needsCamera')}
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

      {view !== null && quad !== null && floorSize !== null ? (
        <FloorOverlay
          quad={quad}
          view={view}
          floorSizeM={floorSize}
          swatch={swatch}
          pattern={pattern}
          showOutline={editing}
        />
      ) : null}

      {showHandles && quad !== null
        ? quad.map((corner, index) => (
            <CornerHandle
              key={index}
              index={index}
              x={corner.x}
              y={corner.y}
              onGrab={onGrab}
              onDrag={onDrag}
            />
          ))
        : null}

      {controlsVisible ? (
        <View style={[styles.controls, { bottom: bottomInset }]}>
          <ControlButton
            label={frozenUri !== null ? t('floor.live') : freezing ? t('floor.freezing') : t('floor.freeze')}
            accessibilityLabel={frozenUri !== null ? t('floor.liveA11y') : t('floor.freezeA11y')}
            disabled={freezing || (frozenUri === null && !ready)}
            onPress={() => {
              void onFreeze();
            }}
          />
          <ControlButton
            label={t('floor.reset')}
            accessibilityLabel={t('floor.resetA11y')}
            onPress={resetOutline}
          />
          <ControlButton
            label={editing ? t('floor.done') : t('floor.adjust')}
            accessibilityLabel={editing ? t('floor.hideHandles') : t('floor.showHandles')}
            primary
            onPress={() => setEditing((current) => !current)}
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

export default FloorPreview;
